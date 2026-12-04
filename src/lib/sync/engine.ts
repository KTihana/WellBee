import { isSampleMode } from '../sample/mode.ts';
import { create } from 'zustand';
import { DecryptError, open, seal } from '../crypto/aead.ts';
import { fromBase64, fromUtf8, toBase64, utf8 } from '../crypto/bytes.ts';
import { blobs } from '../db/blobs.ts';
import { getDb } from '../db/database.ts';
import type { Entity } from '../db/entities.ts';
import { migrateRecord } from '../db/migrations.ts';
import { Repo } from '../db/repo.ts';
import { SCHEMA_VERSION, type StoreName } from '../db/schema.ts';
import { LockedError, session } from '../db/session.ts';
import { repos } from '../db/repos.ts';
import { api, ApiError, type Auth, type DeviceRow } from './api.ts';
import { getHomeServer, isNative } from '../native/homeServer.ts';
import { remoteWins } from './hlc.ts';
import { derivePairKeys, newPairCode, newPairSecret, normalizeCode, normalizeSecret, openPairBlob, sealPairBlob } from './pairing.ts';
import { deriveSyncKeys, newSyncKeyRaw, openLabel, openPayload, recordId, sealLabel, sealPayload, type Payload, type SyncKeys, type WireEntry } from './records.ts';
import type { Profile } from '../db/entities.ts';
import { mergeProfiles } from '../profile.ts';
import { clearDirty, disableTracking, dropDirty, enableTracking, getRec, hasDirty, isDirty, isSyncOn, listDirty, endedReason, getProblems, markChanged, restampAhead, setEnded, setLocalChangeListener, setProblems, setRemote, setServerSkew, SYNC_STORES } from './tracker.ts';

/**
 * Sync engine (docs/sync.md). Runs only while the app is unlocked. Credentials (group id, device id, token, sync key) live
 * sealed under the data key in `keys/sync:cred`; in memory only the derived non-extractable keys are kept.
 */
/** 'error' = the server answered but refused something (not a network problem); 'removed' = another device removed this one; 'reset' = the server forgot the group (months of inactivity). */
export type SyncPhase = 'off' | 'syncing' | 'synced' | 'offline' | 'error' | 'removed' | 'reset';
export interface DeviceLabel { kind: 'phone' | 'laptop'; browser: string; }
export interface DeviceView { id: string; self: boolean; label: DeviceLabel | null; lastSeen: number; createdAt: number; }
interface SyncState { phase: SyncPhase; lastSyncAt: number | null; devices: DeviceView[]; }
export const useSync = create<SyncState>()(() => ({ phase: 'off', lastSyncAt: null, devices: [] }));
const setState = (p: Partial<SyncState>) => useSync.setState(p);

interface Conn { auth: Auth; keys: SyncKeys; }
let conn: Conn | null = null;
let current: Promise<void> | null = null, queued: Promise<void> | null = null, timer: ReturnType<typeof setInterval> | null = null, debounce: ReturnType<typeof setTimeout> | null = null;
let started = false;

const CRED_AAD = 'wellbee:sync-cred:v1';
interface Cred { gid: string; did: string; token: string; sk: string; }

async function saveCred(c: Cred): Promise<void> {
  const s = await seal(session.key(), utf8(JSON.stringify(c)), CRED_AAD);
  await (await getDb()).put('keys', { iv: toBase64(s.iv), ct: toBase64(s.ct) }, 'sync:cred');
}
async function loadCred(): Promise<Cred | null> {
  const w = (await (await getDb()).get('keys', 'sync:cred')) as { iv: string; ct: string } | undefined;
  if (!w) return null;
  try { return JSON.parse(fromUtf8(await open(session.key(), { iv: fromBase64(w.iv), ct: fromBase64(w.ct) }, CRED_AAD))) as Cred; } catch { return null; }
}

/** Auto-name from the browser: "Phone · Chrome", "Laptop · Safari" (kind is shown translated). */
export function detectLabel(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): DeviceLabel {
  const kind = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? 'phone' : 'laptop';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return { kind, browser };
}

async function connect(c: Cred): Promise<void> {
  conn = { auth: { gid: c.gid, did: c.did, token: c.token }, keys: await deriveSyncKeys(fromBase64(c.sk)) };
  receiveFirst = true;
}

/**
 * The first cycle after unlock or pairing receives before it sends, and the hooks below run after every pull, before anything is
 * sent: so a Restart made elsewhere (features/restart) is carried out here before this device's older records could go out alive.
 */
let receiveFirst = true;
const pulledHooks = new Set<() => Promise<unknown>>();
export function onPulled(fn: () => Promise<unknown>): () => void { pulledHooks.add(fn); return () => { pulledHooks.delete(fn); }; }
async function afterPull(): Promise<void> { for (const h of pulledHooks) { try { await h(); } catch { /* a hook failing must not stop sync */ } } }

/** Called once the app is unlocked (and again after a lock/unlock). Safe to call repeatedly. */
export async function initSync(): Promise<void> {
  if (isSampleMode()) return; // made-up data never syncs
  if (!session.isUnlocked()) return;
  if (!(await isSyncOn())) { setState({ phase: (await endedReason()) ?? 'off' }); return; }
  const cred = await loadCred();
  if (!cred) { setState({ phase: 'off' }); return; }
  await connect(cred);
  setState({ phase: 'syncing' });
  start();
  requestSync(0);
}

export function stopSync(): void {
  conn = null;
  if (timer) clearInterval(timer);
  if (debounce) clearTimeout(debounce);
  timer = null; debounce = null;
  if (typeof window !== 'undefined' && started) {
    window.removeEventListener('focus', onWake); window.removeEventListener('online', onWake); document.removeEventListener('visibilitychange', onVis);
  }
  started = false;
  setLocalChangeListener(null);
}

const onWake = () => requestSync(0);
const onVis = () => { if (document.visibilityState === 'visible') requestSync(0); };
function start() {
  if (started) return;
  started = true;
  setLocalChangeListener(() => requestSync(1500));        // right after a local write (debounced)
  timer = setInterval(() => { if (document.visibilityState === 'visible') requestSync(0); }, 30_000);
  window.addEventListener('focus', onWake); window.addEventListener('online', onWake); document.addEventListener('visibilitychange', onVis);
}

export function requestSync(delayMs = 0): void {
  if (isSampleMode()) return;
  if (!conn) return;
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => { debounce = null; void syncNow(); }, delayMs);
}

/** Screens and stores that cache records register here to reload after a pull changed something (see features/sync/SyncRunner). */
const remoteHandlers = new Set<(stores: ReadonlySet<string>) => void>();
export function onRemoteApplied(fn: (stores: ReadonlySet<string>) => void): () => void { remoteHandlers.add(fn); return () => { remoteHandlers.delete(fn); }; }
/** Records of these stores changed in bulk outside the screens' own writes (Restart): tell every cached view to reload, as after a pull. */
export function announceChanged(stores: Iterable<string>): void {
  const set = new Set(stores);
  for (const h of remoteHandlers) { try { h(set); } catch { /* a screen failing to refresh must not break the caller */ } }
}

async function dropLocal(phase: SyncPhase) {
  stopSync();
  await disableTracking();
  if (phase === 'removed' || phase === 'reset') await setEnded(phase);
  setState({ phase, devices: [], lastSyncAt: null });
}

/**
 * One full cycle: push what changed here, then pull what changed elsewhere (the first cycle after unlock or pairing pulls first). Calls never overlap: a call made during a run
 * waits for it and then runs one more cycle (several waiting callers share that one), so a caller always gets a cycle that
 * started after its call.
 */
export function syncNow(): Promise<void> {
  if (isSampleMode()) return Promise.resolve();
  if (!current) { const p = cycle().finally(() => { if (current === p) current = null; }); current = p; return p; }
  queued ??= current.then(() => { queued = null; return syncNow(); });
  return queued;
}

/** "Tap to try again" on the error state: records that were refused are queued once more with fresh stamps (a refused delete stays a delete). */
export async function retrySync(): Promise<void> {
  for (const key of await getProblems()) {
    const i = key.indexOf('/'), store = key.slice(0, i), id = key.slice(i + 1);
    await markChanged(store as StoreName, id, !!(await getRec(store, id))?.t);
  }
  await setProblems([]);
  clockRetries.clear();
  await syncNow();
}

async function cycle(): Promise<void> {
  const c = conn;
  if (!c || !session.isUnlocked()) return;
  try {
    setState({ phase: 'syncing' });
    if (receiveFirst) { await pull(c); await afterPull(); receiveFirst = false; }
    await push(c);
    await pull(c);
    await afterPull();
    // What the pull produced (a merged profile) or let through (a profile held back until the group's copy was seen) goes out in the same cycle.
    if (conn === c && (await hasDirty())) { await push(c); await pull(c); }
    // Records the server refused (too big, over the cap, still-wrong clock) never sync by themselves: keep saying so instead of "Synced".
    setState({ phase: (await getProblems()).length ? 'error' : 'synced', lastSyncAt: Date.now() });
  } catch (e) {
    if (e instanceof LockedError || !session.isUnlocked()) return; // auto-lock mid-cycle: nothing was marked as sent, next cycle after unlock continues
    if (e instanceof ApiError && e.status === 401) await dropLocal(e.reason === 'group-gone' ? 'reset' : 'removed');
    else if (e instanceof ApiError && e.status !== 429 && e.status < 500) setState({ phase: 'error' });
    else setState({ phase: 'offline' });
  }
}

async function readPayload(store: StoreName, id: string, deleted: boolean): Promise<Payload | null> {
  if (deleted) return { s: store, i: id, v: SCHEMA_VERSION, t: 1 };
  if (store === 'blobs') { const b = await blobs.get(id); return b ? { s: store, i: id, v: SCHEMA_VERSION, b: toBase64(b) } : null; }
  const e = await new Repo<Entity>(store).get(id);
  return e ? { s: store, i: id, v: SCHEMA_VERSION, d: e } : null;
}

const clockRetries = new Map<string, number>();

const PROFILE = 'profile/main';
/** `meta/syncProfileMerged` is false from pairing until this device's profile and the group's have been merged (missing = paired before this existed: done). */
const profileMerged = async () => ((await (await getDb()).get('meta', 'syncProfileMerged')) as boolean | undefined) !== false;
/** Until this device has pulled from the group once, its own profile is not sent: it is merged with the group's copy first (see pull). */
const holdProfile = async () => !(await profileMerged()) && ((await (await getDb()).get('meta', 'syncCursor')) as number | undefined) === undefined;

async function push(c: Conn): Promise<void> {
  const hold = await holdProfile();
  for (;;) {
    const dirty = (await listDirty(200)).filter((d) => !(hold && `${d.store}/${d.id}` === PROFILE));
    if (!dirty.length) return;
    const batch: WireEntry[] = [];
    const sent: { store: string; id: string; h: string; rid: string }[] = [];
    let size = 0;
    for (const d of dirty) {
      try {
        const p = await readPayload(d.store, d.id, !!d.rec.t);
        if (!p) { await clearDirty(d.store, d.id, d.rec.h); continue; } // vanished without a tombstone: nothing to send
        const rid = await recordId(c.keys, d.store, d.id);
        const e = await sealPayload(c.keys, rid, d.rec.h, p);
        batch.push(e); sent.push({ store: d.store, id: d.id, h: d.rec.h, rid }); size += e.ct.length;
        if (size > 4_000_000 || batch.length >= 100) break;
      } catch (e) {
        // Only a record that genuinely cannot be decrypted is dropped from the queue. A lock (or any other failure) must stop the cycle
        // with the queue intact, otherwise every remaining change would be marked as sent and lost.
        if (e instanceof DecryptError) { await clearDirty(d.store, d.id, d.rec.h); continue; }
        throw e;
      }
    }
    if (batch.length) {
      const res = await api.push(c.auth, batch);
      if (res.now) setServerSkew(res.now);
      const bad = new Set(res.rejected);
      // This device's clock ran fast: bring the clock back to corrected real time and stamp again every queued or refused record that is still ahead of it.
      if (sent.some((s) => bad.has(s.rid) && res.why?.[s.rid] === 'clock')) await restampAhead();
      const problems = new Set(await getProblems());
      for (const s of sent) {
        const key = `${s.store}/${s.id}`;
        if (!bad.has(s.rid)) { problems.delete(key); await clearDirty(s.store, s.id, s.h); continue; }
        const why = res.why?.[s.rid];
        if (why === 'clock' && (clockRetries.get(key) ?? 0) < 2) { clockRetries.set(key, (clockRetries.get(key) ?? 0) + 1); continue; } // re-stamped above: try again
        await dropDirty(s.store, s.id); // size / cap / invalid (or a clock the server still refuses): retrying cannot help; it is listed and shown as an error
        problems.add(key);
      }
      await setProblems([...problems]);
    }
  }
}

/* ---------- DNA genotype blobs: an unused packed blob is removed only once the one in use is safely here ---------- */

/**
 * Packed genotype blobs that lost (the group's genotypes replaced ours, or ours beat the group's) wait in `meta/syncDnaPending` until the
 * blob the genotype record now points to is present, readable and synced on this device. Only then is the old one removed (and that delete
 * synced), so a blob that never arrived (refused for size, still on its way) can never leave this device without any genotypes.
 */
async function queueDnaCleanup(old: string | undefined): Promise<void> {
  if (!old) return;
  const d = await getDb();
  const list = ((await d.get('meta', 'syncDnaPending')) as string[] | undefined) ?? [];
  if (!list.includes(old)) await d.put('meta', [...list, old], 'syncDnaPending');
}
async function blobSafe(id: string): Promise<boolean> {
  try { if (!(await blobs.get(id))) return false; } catch { return false; }
  return !(await isDirty('blobs', id)) && !(await getProblems()).includes(`blobs/${id}`);
}
async function cleanupDnaBlobs(): Promise<void> {
  const d = await getDb();
  const list = ((await d.get('meta', 'syncDnaPending')) as string[] | undefined) ?? [];
  if (!list.length) return;
  const inUse = (await repos.dnaGenotypes.getMain())?.blobId;
  const keep: string[] = [];
  for (const old of list) {
    if (!inUse || inUse === old) continue;             // no genotypes record, or the old blob is in use again: nothing to remove
    if (await blobSafe(inUse)) await blobs.remove(old); // the blob in use is here: the old one is unused
    else keep.push(old);
  }
  if (keep.length) await d.put('meta', keep, 'syncDnaPending'); else await d.delete('meta', 'syncDnaPending');
}

/** The group's DNA genotype record lost to this device's own (both installed DNA): its packed blob is unused (removed once ours is safe). */
async function dropLosingDnaBlob(p: Payload): Promise<void> {
  if (p.s !== 'dnaGenotypes' || p.t) return;
  const remoteBlob = (p.d as { blobId?: string } | undefined)?.blobId;
  const mine = await repos.dnaGenotypes.getMain();
  if (remoteBlob && mine && mine.blobId !== remoteBlob) await queueDnaCleanup(remoteBlob);
}

/**
 * First profile seen from the group while this device's own profile has not been merged yet: both are merged field by field
 * (lib/profile.ts mergeProfiles) and the result is saved as a new local edit, so it goes to every device. Whoever joined whom, no answers are lost.
 */
async function mergeFirstProfile(e: WireEntry, p: Payload, local: Profile, seenLocal: string | undefined): Promise<boolean> {
  if ((await getRec('profile', 'main'))?.h !== seenLocal) return false; // edited here while we were decrypting: merged on the next pull
  const remote = (p.v < SCHEMA_VERSION ? migrateRecord(p.d as Record<string, unknown>, 'profile', p.v) : p.d) as unknown as Profile;
  if (remoteWins(seenLocal, e.hlc)) await setRemote('profile', 'main', e.hlc, false); // moves the clock past it, so the merged edit ranks above it
  await repos.profile.put(mergeProfiles(local, remote));
  await (await getDb()).put('meta', true, 'syncProfileMerged');
  return true;
}

/**
 * Per-day step ticks (`steps:<date>` in skinLog / hairLog) are ONE record holding a list, so plain last-writer-wins would drop the steps ticked on the
 * other device the same day. When both sides changed it (this device's copy is not pushed yet), the ticked steps are united and saved as a new local edit.
 * (An untick on one side that overlaps a tick on the other keeps the step ticked: losing a tick is worse than keeping one.)
 */
const isStepsRecord = (store: string, id: string) => (store === 'skinLog' || store === 'hairLog') && id.startsWith('steps:');
async function mergeConcurrentSteps(e: WireEntry, p: Payload, seenLocal: string | undefined): Promise<boolean> {
  if (p.t || !p.d || typeof p.d !== 'object' || p.v > SCHEMA_VERSION) return false;
  const repo = new Repo<Entity>(p.s as StoreName);
  const mine = (await repo.get(p.i)) as unknown as Record<string, unknown> | undefined;
  if (!mine || mine.deletedAt || !(await isDirty(p.s, p.i))) return false;
  if ((await getRec(p.s, p.i))?.h !== seenLocal) return false;
  const theirs = (p.v < SCHEMA_VERSION ? migrateRecord(p.d as Record<string, unknown>, p.s as StoreName, p.v) : p.d) as Record<string, unknown>;
  const list = (r: Record<string, unknown>) => (Array.isArray(r.stepsDone) ? (r.stepsDone as string[]) : []);
  const stepsDone = [...new Set([...list(theirs), ...list(mine)])];
  const skipList = (r: Record<string, unknown>) => (Array.isArray(r.stepsSkipped) ? (r.stepsSkipped as string[]) : []);
  const stepsSkipped = [...new Set([...skipList(theirs), ...skipList(mine)])].filter((x) => !stepsDone.includes(x)); // a tick beats a skip
  const labels = { ...((theirs.labels as object | undefined) ?? {}), ...((mine.labels as object | undefined) ?? {}) };
  if (remoteWins(seenLocal, e.hlc)) await setRemote(p.s, p.i, e.hlc, false); // moves the clock past it, so the merged edit ranks above it
  await repo.put({ ...theirs, ...mine, stepsDone, ...(stepsSkipped.length ? { stepsSkipped } : { stepsSkipped: undefined }), ...(Object.keys(labels).length ? { labels } : {}) } as unknown as Entity);
  return true;
}

/** Returns true when the remote version was written. */
async function apply(c: Conn, e: WireEntry, p: Payload, seenLocal: string | undefined): Promise<boolean> {
  const store = p.s as StoreName;
  if (!SYNC_STORES.includes(store)) return false;
  if (typeof p.i !== 'string' || (await recordId(c.keys, store, p.i)) !== e.rid) return false; // payload must belong to the record id it was filed under
  if (p.v > SCHEMA_VERSION) { await (await getDb()).put('meta', SCHEMA_VERSION, 'syncSkipped'); return false; } // newer app wrote it: re-pulled after this app updates
  if ((await getRec(store, p.i))?.h !== seenLocal) return false; // edited here while we were decrypting: our newer version is queued and wins
  const prevDnaBlob = store === 'dnaGenotypes' && !p.t ? (await repos.dnaGenotypes.getMain())?.blobId : undefined;
  const problem = `${store}/${p.i}`, problems = await getProblems();
  if (problems.includes(problem)) await setProblems(problems.filter((k) => k !== problem)); // the group's newer version replaced the refused one
  if (p.t) {
    if (store === 'blobs') await blobs.remove(p.i, { silent: true }); else await new Repo<Entity>(store).remove(p.i, { silent: true });
  } else if (store === 'blobs') {
    await blobs.put(fromBase64(p.b ?? ''), p.i, { silent: true });
  } else {
    const rec = p.v < SCHEMA_VERSION ? migrateRecord(p.d as Record<string, unknown>, store, p.v) : (p.d as Record<string, unknown>);
    await new Repo<Entity>(store).put(rec as unknown as Entity, { keepTimestamps: true, silent: true });
  }
  await setRemote(store, p.i, e.hlc, !!p.t);
  const newDnaBlob = store === 'dnaGenotypes' && !p.t ? (p.d as { blobId?: string }).blobId : undefined;
  if (prevDnaBlob && newDnaBlob && prevDnaBlob !== newDnaBlob) await queueDnaCleanup(prevDnaBlob); // the group's genotypes replaced ours: our old blob goes once theirs is here
  return true;
}

async function pull(c: Conn): Promise<void> {
  const db = await getDb();
  let cursor = ((await db.get('meta', 'syncCursor')) as number | undefined) ?? 0;
  const skipped = (await db.get('meta', 'syncSkipped')) as number | undefined;
  if (skipped !== undefined && SCHEMA_VERSION > skipped) { cursor = 0; await db.delete('meta', 'syncSkipped'); } // app was updated: records it could not read before are re-read (pull is idempotent)
  const touched = new Set<string>();
  try {
    for (;;) {
      const page = await api.pull(c.auth, cursor);
      for (const e of page.entries) {
        if (e.dev === c.auth.did) continue;
        let p: Payload;
        try { p = await openPayload(c.keys, e); } catch { continue; } // not ours / tampered: ignore
        if (typeof p.s !== 'string' || typeof p.i !== 'string') continue;
        if ((await recordId(c.keys, p.s, p.i)) !== e.rid) continue; // payload must belong to the record id it was filed under
        try {
          const local = await getRec(p.s, p.i);
          const mine = `${p.s}/${p.i}` === PROFILE && !p.t && p.d && p.v <= SCHEMA_VERSION && !(await profileMerged()) ? await repos.profile.getMain() : undefined;
          if (mine) { if (await mergeFirstProfile(e, p, mine, local?.h)) touched.add('profile'); }
          else if (isStepsRecord(p.s, p.i) && (await mergeConcurrentSteps(e, p, local?.h))) touched.add(p.s);
          else if (remoteWins(local?.h, e.hlc)) { if (await apply(c, e, p, local?.h)) touched.add(p.s); }
          else await dropLosingDnaBlob(p);
        } catch (err) {
          if (err instanceof LockedError || !session.isUnlocked()) throw err;
          // One record this app cannot store (malformed, or a migration failed) must never stop the rest, nor this device's own
          // edits going out (the first cycle receives before it sends). It is skipped, shown as a sync problem, and re-read after an app update.
          await skipBadEntry(`${p.s}/${p.i}`, err);
        }
      }
      cursor = page.cursor;
      await db.put('meta', cursor, 'syncCursor');
      if (!page.more) break;
    }
    // Our own profile is on the server and the group has been read after that: every later profile version already contains ours.
    // (A device without any profile yet simply takes the group's copy; it counts as merged once that copy is here.)
    if (!(await profileMerged()) && (await getRec('profile', 'main')) && !(await isDirty('profile', 'main'))) await db.put('meta', true, 'syncProfileMerged');
    await cleanupDnaBlobs();
  } finally {
    if (touched.size) for (const h of remoteHandlers) { try { h(touched); } catch { /* a screen failing to refresh must not break sync */ } }
  }
}

/** A received record that could not be applied: listed in `syncProblems` (the status shows the error state) and re-read after an app update. */
async function skipBadEntry(key: string, err: unknown): Promise<void> {
  const problems = await getProblems();
  if (!problems.includes(key)) await setProblems([...problems, key]);
  const db = await getDb();
  if (((await db.get('meta', 'syncSkipped')) as number | undefined) === undefined) await db.put('meta', SCHEMA_VERSION, 'syncSkipped');
  console.warn(`sync: skipped a received record that could not be applied (${problems.length + (problems.includes(key) ? 0 : 1)} problem(s))`, err);
}

/** Resolves once this device has done its first pull (or sync is off / the server is unreachable for a few seconds). Used to avoid seeding starter content that the group already has. */
export async function waitForFirstSync(maxMs = 8000): Promise<void> {
  if (!session.isUnlocked() || !(await isSyncOn())) return;
  const db = await getDb();
  if (((await db.get('meta', 'syncCursor')) as number | undefined) !== undefined) return;
  await initSync();
  await Promise.race([syncNow().catch(() => {}), new Promise<void>((r) => setTimeout(r, maxMs))]);
}

/* ---------------- pairing ---------------- */

let making: Promise<Conn> | null = null;
/** This device's group, made on first use. Never a second one: a pairing already stored here (sync restarting after a lock or reload) is reused, and two quick taps share one call. */
function ensureGroup(): Promise<Conn> {
  if (conn) return Promise.resolve(conn);
  making ??= makeGroup().finally(() => { making = null; });
  return making;
}
async function makeGroup(): Promise<Conn> {
  const stored = (await isSyncOn()) ? await loadCred() : null;
  if (stored) { await initSync(); if (conn) return conn; await connect(stored); return conn!; }
  const auth = await api.createGroup();
  const raw = newSyncKeyRaw();
  await saveCred({ ...auth, sk: toBase64(raw) });
  await enableTracking(auth.did);
  await connect({ ...auth, sk: toBase64(raw) });
  await api.setLabel(auth, await sealLabel(conn!.keys, auth.did, detectLabel()));
  start();
  requestSync(0);
  return conn!;
}

export interface PairOffer { code: string; link: string; expiresAt: number; }

/** Where a phone can reach this server: on the Mac itself (localhost) the QR must carry the LAN address instead. */
async function shareableOrigin(auth: Auth): Promise<string> {
  if (isNative()) return getHomeServer(); // the APK is served from https://localhost: the laptop must open the Mac's address
  const { hostname, port, protocol } = location;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname !== '[::1]') return location.origin;
  try { const { hosts } = await api.lan(auth); if (hosts[0]) return `${protocol}//${hosts[0]}${port ? `:${port}` : ''}`; } catch { /* keep localhost */ }
  return location.origin;
}

/**
 * "Add a device" on an already-paired (or not yet paired) device. One pairing, two ways in, both single use for 10 minutes:
 * a 128-bit secret in the QR link (never guessable) and a 10-character code to type on a laptop.
 */
export async function startPairing(): Promise<PairOffer> {
  const c = await ensureGroup();
  const cred = (await loadCred())!;
  const sk = fromBase64(cred.sk);
  const code = newPairCode(), secret = newPairSecret();
  const [typed, linked] = await Promise.all([derivePairKeys(code), derivePairKeys(secret, 1)]);
  const offers = [{ pid: typed.pid, blob: await sealPairBlob(typed, sk) }, { pid: linked.pid, blob: await sealPairBlob(linked, sk) }];
  const { expiresAt } = await api.createPair(c.auth, offers);
  return { code, link: `${await shareableOrigin(c.auth)}/#/join?s=${secret}`, expiresAt };
}

export type JoinResult = 'ok' | 'invalid' | 'nocode' | 'slow' | 'offline';

/** "Join with a code" (typed code or the QR link's secret) on a new device. Local data is kept and merged in; nothing is overwritten. */
export async function joinWithCode(input: string): Promise<JoinResult> {
  const code = normalizeCode(input), secret = code ? null : normalizeSecret(input);
  if (!code && !secret) return 'invalid';
  try {
    const pk = code ? await derivePairKeys(code) : await derivePairKeys(secret!, 1);
    const claimed = await api.claim(pk.pid);
    let sk: Uint8Array<ArrayBuffer>;
    try { sk = await openPairBlob(pk, claimed.blob); } catch { return 'invalid'; }
    if (conn) { try { await api.removeDevice(conn.auth, conn.auth.did); } catch { /* old group unreachable: just leave it */ } }
    await dropLocal('syncing');
    const cred: Cred = { gid: claimed.gid, did: claimed.did, token: claimed.token, sk: toBase64(sk) };
    await saveCred(cred);
    // This device's profile is merged field by field with the group's on the first sync (see pull), whichever device joined whom.
    await enableTracking(claimed.did);
    await connect(cred);
    await api.setLabel(conn!.auth, await sealLabel(conn!.keys, claimed.did, detectLabel()));
    start();
    await syncNow();
    return 'ok';
  } catch (e) {
    if (e instanceof ApiError) return e.status === 429 ? 'slow' : 'nocode';
    return 'offline';
  }
}

export async function refreshDevices(): Promise<DeviceView[]> {
  if (!conn) return [];
  try {
    const { devices } = await api.devices(conn.auth);
    const keys = conn.keys;
    const views = await Promise.all(devices.map(async (d: DeviceRow): Promise<DeviceView> => ({ id: d.id, self: d.self, lastSeen: d.lastSeen, createdAt: d.createdAt, label: d.label ? await openLabel<DeviceLabel>(keys, d.id, d.label) : null })));
    views.sort((a, b) => Number(b.self) - Number(a.self) || a.lastSeen - b.lastSeen);
    setState({ devices: views });
    return views;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) await dropLocal(e.reason === 'group-gone' ? 'reset' : 'removed');
    return [];
  }
}

export async function removeDevice(id: string): Promise<void> {
  if (!conn) return;
  const me = conn.auth.did;
  try { await api.removeDevice(conn.auth, id); } catch (e) { if (!(e instanceof ApiError && e.status === 401)) throw e; }
  if (id === me) await dropLocal('off'); else await refreshDevices();
}

export const isPaired = () => conn !== null;

/** Best effort, for "Delete all data": take this device off the server's list (the group disappears when it was the last one). */
export async function leaveGroupBestEffort(): Promise<void> {
  try {
    if (!session.isUnlocked() || !(await isSyncOn())) return;
    const cred = conn?.auth ?? (await loadCred());
    if (cred) await Promise.race([api.removeDevice({ gid: cred.gid, did: cred.did, token: cred.token }, cred.did), new Promise((r) => setTimeout(r, 3000))]);
  } catch { /* offline: the server forgets unused groups on its own */ }
}
