import { getDb } from '../db/database.ts';
import { STORE_NAMES, type EncRow, type StoreName } from '../db/schema.ts';
import { formatHlc, hlcFromIso, MAX_DRIFT_MS, observe, parseHlc, SEED_HLC_WALL, tick, type ClockState } from './hlc.ts';

/**
 * Local change tracking for sync. Plain-store bookkeeping only (ids and clock stamps, no content):
 *   meta  `syncOn`  boolean, `syncDid` this device's id, `syncClock` {wall,counter}
 *   keys  `sync:rec:<store>/<id>`   { h: hlc of the version this device holds, t?: 1 when that version is a delete }
 *   keys  `sync:dirty:<store>/<id>` 1  (not pushed yet)
 *   keys  `sync:gone:<store>/<id>`  ISO time of a delete made while sync was off (becomes a tombstone when sync is switched on)
 * `mark` is called by Repo / blobs on every write and delete. It does nothing until sync is switched on.
 */
export const NOT_SYNCED: readonly StoreName[] = ['kv', 'products']; // per-device prefs and a re-downloadable cache
export const SYNC_STORES: readonly StoreName[] = STORE_NAMES.filter((s) => !NOT_SYNCED.includes(s));

export interface RecState { h: string; t?: 1; }
/** Meta keys that describe this device's state in one group: cleared when it joins, leaves or is removed. */
const PER_GROUP_META = ['syncCursor', 'syncSkipped', 'syncProblems', 'syncProfileMerged', 'syncDnaPending'];
const REC = 'sync:rec:', DIRTY = 'sync:dirty:', GONE = 'sync:gone:';
const range = (prefix: string) => IDBKeyRange.bound(prefix, prefix + '￿');

let loaded: Promise<{ on: boolean; did: string }> | null = null;
let onLocalChange: (() => void) | null = null;
export const setLocalChangeListener = (fn: (() => void) | null) => { onLocalChange = fn; };

async function load() {
  const db = await getDb();
  return { on: ((await db.get('meta', 'syncOn')) as boolean | undefined) === true, did: ((await db.get('meta', 'syncDid')) as string | undefined) ?? '' };
}
const ctx = () => (loaded ??= load());
export const resetTrackerCache = () => { loaded = null; };
export const isSyncOn = async () => (await ctx()).on;
export const deviceId = async () => (await ctx()).did;

/**
 * Server time minus our clock, learned from push answers. It only ever slows a device whose clock runs ahead (by more than 5 min),
 * and by at most a day: a server (or Mac) clock that is wrong or lying can never push this device's stamps into the future.
 */
let skewMs = 0;
const SKEW_MIN_MS = 5 * 60_000, SKEW_MAX_MS = 24 * 3600_000;
export const setServerSkew = (serverNow: number): void => { const d = serverNow - Date.now(); skewMs = d < -SKEW_MIN_MS ? Math.max(d, -SKEW_MAX_MS) : 0; };
/** This device's best idea of real time: its clock, corrected when the server showed it is fast. */
export const correctedNow = (): number => Date.now() + skewMs;
/**
 * A record version stamped more than this ahead of real time cannot be ours to build on (the server refuses stamps more than 1 h
 * ahead): a new local version of it is stamped from the clock instead of just above it, and on a clock refusal it is stamped again.
 */
export const AHEAD_LIMIT_MS = 55 * 60_000;

async function nextStamp(db: Awaited<ReturnType<typeof getDb>>, did: string, prior?: string): Promise<string> {
  const now = correctedNow();
  let cur = ((await db.get('meta', 'syncClock')) as ClockState | undefined) ?? { wall: 0, counter: 0 };
  // The stored clock ran ahead of real time (this device's clock was fast and has been fixed): bring it back, so it never stays in the future.
  if (cur.wall > now + MAX_DRIFT_MS) cur = { wall: now, counter: 0 };
  const next = tick(cur, now);
  await db.put('meta', next, 'syncClock');
  let h = formatHlc(next, did);
  // A new version must rank above the version it replaces (its own earlier stamp, or a remote one a little ahead), or other devices keep the old one.
  const p = prior ? parseHlc(prior) : null;
  if (p && prior! >= h && p.wall <= now + AHEAD_LIMIT_MS) h = formatHlc(tick(p, p.wall), did);
  return h;
}

/**
 * A local write (`deleted` false) or hard delete (true) happened. `stampAt`: see below. `seed`: content the app made on its own (a starter routine, a migrated
 * default). It gets the lowest possible stamp (wall 0), so any real edit or delete of the same record, on any device, wins over it.
 */
export async function markChanged(store: StoreName, id: string, deleted: boolean, opts: { seed?: boolean; stampAt?: number } = {}): Promise<void> {
  if (NOT_SYNCED.includes(store)) return;
  const c = await ctx();
  if (!c.on) {
    // Not paired: remember deletes only (no content), so a starter or other seeded record she deleted here is not brought back by
    // another device's copy of it when the two pair later (enableTracking turns these into tombstones).
    if (deleted) await (await getDb()).put('keys', new Date().toISOString(), `${GONE}${store}/${id}`);
    return;
  }
  const db = await getDb();
  const prior = ((await db.get('keys', `${REC}${store}/${id}`)) as RecState | undefined)?.h;
  // stampAt (Restart): the change counts as made at that moment, so it beats every older version and loses to anything newer, whenever it is carried out.
  const at = opts.stampAt !== undefined ? formatHlc({ wall: opts.stampAt, counter: 0 }, c.did) : undefined;
  const h = opts.seed ? formatHlc({ wall: SEED_HLC_WALL, counter: 0 }, c.did) : at && (!prior || at > prior) ? at : await nextStamp(db, c.did, prior);
  const rec: RecState = deleted ? { h, t: 1 } : { h };
  const tx = db.transaction('keys', 'readwrite');
  void tx.store.put(rec, `${REC}${store}/${id}`);
  void tx.store.put(1, `${DIRTY}${store}/${id}`);
  await tx.done;
  onLocalChange?.();
}

export async function getRec(store: string, id: string): Promise<RecState | undefined> {
  return (await getDb()).get('keys', `${REC}${store}/${id}`);
}

/** Remote version applied: remember its stamp, not dirty, and move the local clock past it. */
export async function setRemote(store: string, id: string, h: string, deleted: boolean): Promise<void> {
  const db = await getDb();
  const clock = ((await db.get('meta', 'syncClock')) as ClockState | undefined) ?? { wall: 0, counter: 0 };
  const tx = db.transaction(['keys', 'meta'], 'readwrite');
  void tx.objectStore('keys').put(deleted ? { h, t: 1 } : { h }, `${REC}${store}/${id}`);
  void tx.objectStore('keys').delete(`${DIRTY}${store}/${id}`);
  void tx.objectStore('meta').put(observe(clock, h), 'syncClock');
  await tx.done;
}

export async function listDirty(limit = 1000): Promise<{ store: StoreName; id: string; rec: RecState }[]> {
  const db = await getDb();
  const keys = (await db.getAllKeys('keys', range(DIRTY), limit)) as string[];
  const out: { store: StoreName; id: string; rec: RecState }[] = [];
  for (const k of keys) {
    const sid = k.slice(DIRTY.length);
    const slash = sid.indexOf('/');
    const store = sid.slice(0, slash) as StoreName, id = sid.slice(slash + 1);
    const rec = (await db.get('keys', `${REC}${sid}`)) as RecState | undefined;
    if (rec) out.push({ store, id, rec });
    else await db.delete('keys', k);
  }
  return out;
}

/**
 * A push was refused because a stamp is too far ahead (this device's clock was fast). Every queued or refused record stamped more than
 * AHEAD_LIMIT_MS past corrected real time is stamped again from the (rebased) clock, keeping its delete flag. Returns how many.
 */
export async function restampAhead(): Promise<number> {
  const c = await ctx();
  if (!c.on) return 0;
  const db = await getDb();
  const limit = correctedNow() + AHEAD_LIMIT_MS;
  const dirty = ((await db.getAllKeys('keys', range(DIRTY))) as string[]).map((k) => k.slice(DIRTY.length));
  let n = 0;
  for (const sid of new Set([...dirty, ...(await getProblems())])) {
    const rec = (await db.get('keys', `${REC}${sid}`)) as RecState | undefined;
    const p = rec ? parseHlc(rec.h) : null;
    if (!rec || !p || p.wall <= limit) continue;
    const slash = sid.indexOf('/');
    await markChanged(sid.slice(0, slash) as StoreName, sid.slice(slash + 1), !!rec.t);
    n++;
  }
  return n;
}

export async function isDirty(store: string, id: string): Promise<boolean> { return (await (await getDb()).get('keys', `${DIRTY}${store}/${id}`)) !== undefined; }
/** Take a record off the push queue whatever its stamp (it was refused and is listed as a problem; "try again" queues it once more). */
export async function dropDirty(store: string, id: string): Promise<void> { await (await getDb()).delete('keys', `${DIRTY}${store}/${id}`); }

/** After a successful push: clear dirty only if the record was not changed again meanwhile. */
export async function clearDirty(store: string, id: string, pushedH: string): Promise<void> {
  const db = await getDb();
  const rec = (await db.get('keys', `${REC}${store}/${id}`)) as RecState | undefined;
  if (!rec || rec.h === pushedH) await db.delete('keys', `${DIRTY}${store}/${id}`);
}

export async function hasDirty(): Promise<boolean> { return ((await (await getDb()).getAllKeys('keys', range(DIRTY), 1)) as string[]).length > 0; }

/**
 * Switch sync on (after pairing): every existing record that has no stamp yet gets one derived from its own last-edit time and
 * is queued, so the first sync MERGES this device's data with the group's instead of overwriting either side. Seeded records carry
 * updatedAt = epoch, so they get wall 0 here too. The profile is merged field by field on the first sync (engine).
 */
export async function enableTracking(did: string): Promise<number> {
  const db = await getDb();
  await db.put('meta', did, 'syncDid');
  await db.put('meta', true, 'syncOn');
  for (const k of ['syncRemoved', ...PER_GROUP_META]) await db.delete('meta', k);
  await db.put('meta', false, 'syncProfileMerged'); // the first sync merges this device's profile with the group's (engine)
  resetTrackerCache();
  let queued = 0;
  for (const store of SYNC_STORES) {
    let cur = await db.transaction(store).store.index('updatedAt').openCursor();
    const found: { id: string; updatedAt: string }[] = [];
    while (cur) { const row = cur.value as EncRow; found.push({ id: row.id, updatedAt: row.updatedAt }); cur = await cur.continue(); }
    const tx = db.transaction('keys', 'readwrite');
    for (const f of found) {
      if (await tx.store.get(`${REC}${store}/${f.id}`)) continue;
      const h = hlcFromIso(f.updatedAt, did);
      void tx.store.put({ h } satisfies RecState, `${REC}${store}/${f.id}`);
      void tx.store.put(1, `${DIRTY}${store}/${f.id}`);
      queued++;
    }
    await tx.done;
  }
  // Deletes made before pairing: a tombstone stamped with the time of the delete, unless the record exists again.
  const gone = (await db.getAllKeys('keys', range(GONE))) as string[];
  for (const k of gone) {
    const sid = k.slice(GONE.length), slash = sid.indexOf('/');
    const at = (await db.get('keys', k)) as string;
    const exists = (await db.getKey(sid.slice(0, slash) as StoreName, sid.slice(slash + 1))) !== undefined;
    const tx = db.transaction('keys', 'readwrite');
    if (!exists && !(await tx.store.get(`${REC}${sid}`))) {
      void tx.store.put({ h: hlcFromIso(at, did), t: 1 } satisfies RecState, `${REC}${sid}`);
      void tx.store.put(1, `${DIRTY}${sid}`);
      queued++;
    }
    void tx.store.delete(k);
    await tx.done;
  }
  return queued;
}

/** This id was deleted here (a synced tombstone, or a delete made before pairing). */
export async function wasDeleted(store: string, id: string): Promise<boolean> {
  const db = await getDb();
  return !!((await db.get('keys', `${REC}${store}/${id}`)) as RecState | undefined)?.t || (await db.get('keys', `${GONE}${store}/${id}`)) !== undefined;
}

/** Forget everything about sync on this device (leaving a group / being removed / joining another). Data is untouched. */
export async function disableTracking(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['keys', 'meta'], 'readwrite');
  void tx.objectStore('keys').delete(range(REC));
  void tx.objectStore('keys').delete(range(DIRTY));
  void tx.objectStore('keys').delete('sync:cred');
  for (const k of ['syncOn', 'syncDid', 'syncClock', ...PER_GROUP_META]) void tx.objectStore('meta').delete(k);
  await tx.done;
  resetTrackerCache();
}

/** Why this device stopped syncing, remembered across reloads until the user pairs again: another device removed it, or the server forgot the group. */
export type EndedReason = 'removed' | 'reset';
export async function setEnded(v: EndedReason | null): Promise<void> { const db = await getDb(); if (v) await db.put('meta', v, 'syncRemoved'); else await db.delete('meta', 'syncRemoved'); }
export async function endedReason(): Promise<EndedReason | null> { return ((await (await getDb()).get('meta', 'syncRemoved')) as EndedReason | undefined) ?? null; }

/** Records the server refused for size/cap/clock: shown as an error until they sync (`store/id` list in meta). */
export async function getProblems(): Promise<string[]> { return ((await (await getDb()).get('meta', 'syncProblems')) as string[] | undefined) ?? []; }
export async function setProblems(list: string[]): Promise<void> { const db = await getDb(); if (list.length) await db.put('meta', list, 'syncProblems'); else await db.delete('meta', 'syncProblems'); }
