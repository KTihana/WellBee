import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { useSettings } from '../../store/settings';
import { applyPrefs, startPrefSync, stopPrefSync } from '../../features/sync/prefs.ts';
import { loadFavourites, toggleFavourite } from '../../features/nutrition/favourites.ts';
import { useProfile } from '../../features/setup/profileStore.ts';
import { hlcFromIso } from './hlc.ts';
import * as engine from './engine.ts';
import { derivePairKeys, sealPairBlob } from './pairing.ts';
import { deriveSyncKeys, openPayload, recordId, sealPayload, type SyncKeys } from './records.ts';
import { endedReason, getProblems, listDirty, resetTrackerCache } from './tracker.ts';

/** Engine-level regressions from the independent review (each test names the bug it pins). fetch is replaced by a tiny fake server. */
const g = globalThis as unknown as Record<string, unknown>;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
type Fake = (url: string, body: any) => Response | Promise<Response>;
const serve = (fn: Fake) => { g.fetch = async (url: string, init?: RequestInit) => fn(String(url), init?.body ? JSON.parse(init.body as string) : {}); };

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  g.window = { addEventListener() {}, removeEventListener() {} };
  g.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {} };
  g.location = { origin: 'https://x', hostname: 'x', port: '', protocol: 'https:', hash: '' };
});
beforeEach(async () => {
  engine.stopSync(); stopPrefSync();
  await new Promise((r) => setTimeout(r, 20));
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});

describe('auto-lock during a push (review #1)', () => {
  it('keeps every unsent change queued instead of marking it as sent', async () => {
    for (let i = 0; i < 150; i++) await repos.waterLog.put({ date: '2026-11-10', ml: 250 } as never); // before sync is on
    let pushed = 0;
    serve((url, body) => {
      if (url.endsWith('/group')) return json({ gid: 'G', did: 'dev00001', token: 't' });
      if (url.endsWith('/push')) { pushed += body.entries.length; session.lock(); return json({ accepted: body.entries.length, rejected: [], seq: pushed }); }
      if (url.includes('/pull')) return json({ entries: [], cursor: 0, more: false, head: 0 });
      return json({ ok: true });
    });
    const key = session.key();
    await engine.startPairing();
    await engine.syncNow().catch(() => {});
    session.unlock(key); // the user unlocks again
    engine.stopSync();
    const left = (await listDirty(1000)).length;
    expect(pushed).toBeGreaterThan(0);
    expect(left).toBeGreaterThan(0);
    expect(pushed + left).toBe(150); // nothing silently dropped
  });
});

describe('joining a device that already finished setup (review #2, #4, #6)', () => {
  async function phoneSide() {
    const sk = randomBytes(32), keys = await deriveSyncKeys(sk);
    const code = 'ABCDEFGHJK', pk = await derivePairKeys(code);
    const blob = await sealPairBlob(pk, sk);
    const old = new Date(Date.now() - 864e5).toISOString();
    const phoneHlc = hlcFromIso(old, 'phone001');
    const phoneProfile = await sealPayload(keys, await recordId(keys, 'profile', 'main'), phoneHlc,
      { s: 'profile', i: 'main', v: 1, d: { id: 'main', goals: ['sleep', 'cycle'], allergies: ['nuts'], asked: { a: 'answered' }, createdAt: old, updatedAt: old, setupDoneAt: old } });
    return { sk, keys, code, blob, phoneHlc, phoneProfile };
  }

  it("the group's real profile wins over a fresh default profile made by 'Set up later'", async () => {
    await repos.profile.setMain({ goals: [], asked: {}, setupDoneAt: new Date().toISOString() } as never);
    const p = await phoneSide();
    const pushed: any[] = [];
    serve((url, body) => {
      if (url.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob: p.blob });
      if (url.endsWith('/push')) { pushed.push(...body.entries); return json({ accepted: body.entries.length, rejected: [], seq: 9 }); }
      if (url.includes('/pull')) return json(url.includes('since=0') ? { entries: [{ ...p.phoneProfile, seq: 1, dev: 'phone001' }], cursor: 1, more: false, head: 1 } : { entries: [], cursor: 1, more: false, head: 1 });
      return json({ ok: true });
    });
    const seen: string[][] = [];
    const off = engine.onRemoteApplied((s) => seen.push([...s]));
    expect(await engine.joinWithCode(p.code)).toBe('ok');
    off();
    expect((await repos.profile.getMain())?.goals).toEqual(['sleep', 'cycle']);
    const entries = await Promise.all(pushed.map(async (e) => ({ e, p: await openPayload(p.keys, e) })));
    // the default profile is never sent on its own: only the merge with the group's copy goes out (review round 3, H1')
    const sent = entries.filter((x) => x.p.s === 'profile');
    expect(sent.length).toBeGreaterThan(0);
    for (const x of sent) expect((x.p.d as any).goals).toEqual(['sleep', 'cycle']);
    expect(seen.flat()).toContain('profile');          // open screens are told to reload (review #4)
  });

  it('a profile that was really filled in is not demoted', async () => {
    await repos.profile.setMain({ goals: ['energy'], heightCm: 170, asked: { x: 'answered' }, setupDoneAt: new Date().toISOString() } as never);
    const p = await phoneSide();
    const pushed: any[] = [];
    serve((url, body) => {
      if (url.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob: p.blob });
      if (url.endsWith('/push')) { pushed.push(...body.entries); return json({ accepted: body.entries.length, rejected: [], seq: 9 }); }
      return json({ entries: [], cursor: 0, more: false, head: 0 });
    });
    await engine.joinWithCode(p.code);
    expect((await Promise.all(pushed.map((e) => openPayload(p.keys, e)))).some((x) => x.s === 'profile')).toBe(true);
  });

  it('records written by a newer app are re-pulled after this app is updated', async () => {
    const p = await phoneSide();
    const future = await sealPayload(p.keys, await recordId(p.keys, 'waterLog', 'w1'), hlcFromIso(new Date().toISOString(), 'phone001'), { s: 'waterLog', i: 'w1', v: 99, d: { id: 'w1' } });
    const sinces: number[] = [];
    serve((url) => {
      if (url.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob: p.blob });
      if (url.includes('/pull')) { const since = Number(new URL(`http://h${url.slice(url.indexOf('/api'))}`).searchParams.get('since')); sinces.push(since); return json(since >= 1 ? { entries: [], cursor: since, more: false, head: 1 } : { entries: [{ ...future, seq: 1, dev: 'phone001' }], cursor: 1, more: false, head: 1 }); }
      return json({ accepted: 0, rejected: [], seq: 0 });
    });
    await engine.joinWithCode(p.code);
    expect(await repos.waterLog.get('w1')).toBeUndefined();
    const db = await getDb();
    expect(await db.get('meta', 'syncSkipped')).toBeDefined();
    await db.put('meta', 0, 'syncSkipped'); // pretend the app was updated since the record was skipped
    const before = sinces.length;
    await engine.syncNow();
    expect(sinces.slice(before)[0]).toBe(0);    // pulled from the start again
  });

  it('ignores a pulled entry whose payload claims another record than the id it is filed under', async () => {
    const p = await phoneSide();
    const forged = await sealPayload(p.keys, await recordId(p.keys, 'waterLog', 'innocent'), hlcFromIso(new Date().toISOString(), 'phone001'), { s: 'waterLog', i: 'victim', v: 1, d: { id: 'victim', date: '2026-11-10', ml: 1, createdAt: 'x', updatedAt: 'y' } });
    serve((url) => {
      if (url.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob: p.blob });
      if (url.includes('/pull')) return json(url.includes('since=0') ? { entries: [{ ...forged, seq: 1, dev: 'phone001' }], cursor: 1, more: false, head: 1 } : { entries: [], cursor: 1, more: false, head: 1 });
      return json({ accepted: 0, rejected: [], seq: 0 });
    });
    await engine.joinWithCode(p.code);
    expect(await repos.waterLog.get('victim')).toBeUndefined();
  });
});

describe('server answers (review #7, removal state)', () => {
  it('a refused record does not stick the queue, and is not shown as being offline', async () => {
    serve((url, body) => {
      if (url.endsWith('/group')) return json({ gid: 'G', did: 'dev00001', token: 't' });
      if (url.endsWith('/push')) return json({ accepted: 0, rejected: body.entries.map((e: any) => e.rid), seq: 0 });
      if (url.includes('/pull')) return json({ entries: [], cursor: 0, more: false, head: 0 });
      return json({ ok: true });
    });
    await repos.waterLog.put({ date: '2026-11-10', ml: 1 } as never);
    await engine.startPairing();
    await engine.syncNow();
    expect((await listDirty()).length).toBe(0);              // the queue is not stuck
    expect(engine.useSync.getState().phase).toBe('error');   // and the refusal is visible, not "Synced" (and not "offline")
  });
  it('a 400 from the server is "error", not "Waiting for home Wi-Fi"; a lost connection is offline', async () => {
    serve((url) => {
      if (url.endsWith('/group')) return json({ gid: 'G', did: 'dev00001', token: 't' });
      if (url.includes('/pull')) return json({ error: 'bad' }, 400);
      return json({ ok: true });
    });
    await engine.startPairing();
    await engine.syncNow();
    expect(engine.useSync.getState().phase).toBe('error');
    g.fetch = async () => { throw new TypeError('network'); };
    await engine.syncNow();
    expect(engine.useSync.getState().phase).toBe('offline');
  });
  it('being removed is remembered across reloads', async () => {
    serve((url) => (url.endsWith('/group') ? json({ gid: 'G', did: 'dev00001', token: 't' }) : url.includes('/pull') ? json({ error: 'unauthorized' }, 401) : json({ ok: true })));
    await engine.startPairing();
    await engine.syncNow();
    expect(engine.useSync.getState().phase).toBe('removed');
    expect(await endedReason()).toBe('removed');
    engine.useSync.setState({ phase: 'off' });
    await engine.initSync();
    expect(engine.useSync.getState().phase).toBe('removed');
  });
});

describe('typed-code join after setup, rejections, resets (re-review H1, M1, L2)', () => {
  it('a profile filled in during first-launch setup does not replace the group profile (equipment, allergies, asked flags survive)', async () => {
    await repos.profile.setMain({ goals: ['energy'], asked: {}, setupDoneAt: new Date().toISOString() } as never);
    const sk = randomBytes(32), keys = await deriveSyncKeys(sk);
    const code = 'ABCDEFGHJK', pk = await derivePairKeys(code);
    const blob = await sealPairBlob(pk, sk);
    const old = new Date(Date.now() - 864e5).toISOString();
    const rid = await recordId(keys, 'profile', 'main');
    const phone = await sealPayload(keys, rid, hlcFromIso(old, 'phone001'), { s: 'profile', i: 'main', v: 1, d: { id: 'main', goals: ['sleep', 'cycle'], allergies: ['nuts'], equipment: ['bands'], asked: { a: 'answered' }, createdAt: old, updatedAt: old, setupDoneAt: old } });
    const server = new Map<string, any>([[rid, { ...phone, seq: 1, dev: 'phone001' }]]);
    let seq = 1;
    serve((url, body) => {
      if (url.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob });
      if (url.endsWith('/push')) { for (const e of body.entries) { const c = server.get(e.rid); if (!c || c.hlc < e.hlc) server.set(e.rid, { ...e, seq: ++seq, dev: 'lap00001' }); } return json({ accepted: 0, rejected: [], seq }); }
      if (url.includes('/pull')) { const since = Number(/since=(\d+)/.exec(url)![1]); const es = [...server.values()].filter((e) => e.seq > since).sort((a, b) => a.seq - b.seq); return json({ entries: es, cursor: es.length ? es[es.length - 1].seq : since, more: false, head: seq }); }
      return json({ ok: true });
    });
    expect(await engine.joinWithCode(code)).toBe('ok');
    const local = await repos.profile.getMain() as any;
    expect([...local.goals].sort()).toEqual(['cycle', 'energy', 'sleep']); // merged field by field: her setup answer and the group's goals
    expect(local.equipment).toEqual(['bands']);
    const onServer = await openPayload(keys, server.get(rid)) as any;
    expect([...onServer.d.goals].sort()).toEqual(['cycle', 'energy', 'sleep']);
    expect(onServer.d.equipment).toEqual(['bands']);
    expect(onServer.d.allergies).toEqual(['nuts']);
  });

  const setupGroup = async (pushAnswer: (body: any) => unknown) => {
    serve((url, body) => {
      if (url.endsWith('/group')) return json({ gid: 'G', did: 'dev00001', token: 't' });
      if (url.endsWith('/push')) return json(pushAnswer(body));
      if (url.includes('/pull')) return json({ entries: [], cursor: 0, more: false, head: 0 });
      return json({ ok: true });
    });
    await engine.startPairing();
  };
  it('records the server refuses (size / cap) show an error instead of "Synced", and are queued again on retry', async () => {
    await repos.waterLog.put({ date: '2026-11-10', ml: 1 } as never);
    let refuse = true;
    await setupGroup((body) => (refuse ? { accepted: 0, rejected: body.entries.map((e: any) => e.rid), why: Object.fromEntries(body.entries.map((e: any) => [e.rid, 'size'])), now: Date.now(), seq: 0 } : { accepted: body.entries.length, rejected: [], now: Date.now(), seq: 1 }));
    await engine.syncNow();
    expect(engine.useSync.getState().phase).toBe('error');
    expect((await getProblems()).length).toBeGreaterThan(0);
    refuse = false;
    await engine.retrySync();
    expect(engine.useSync.getState().phase).toBe('synced');
    expect(await getProblems()).toEqual([]);
  });
  it('a record rejected for a wrong clock is stamped again and retried, not dropped', async () => {
    await repos.waterLog.put({ date: '2026-11-10', ml: 1 } as never);
    const stamps: string[] = [];
    let n = 0;
    await setupGroup((body) => {
      stamps.push(...body.entries.map((e: any) => e.hlc));
      if (n++ === 0) return { accepted: 0, rejected: body.entries.map((e: any) => e.rid), why: Object.fromEntries(body.entries.map((e: any) => [e.rid, 'clock'])), now: Date.now() + 3 * 864e5, seq: 0 };
      return { accepted: body.entries.length, rejected: [], now: Date.now() + 3 * 864e5, seq: 1 };
    });
    await engine.syncNow(); await engine.syncNow(); await engine.syncNow();
    expect((await listDirty()).length).toBe(0);
    expect(await getProblems()).toEqual([]);
    expect(engine.useSync.getState().phase).toBe('synced');
  });
  it('a group the server forgot is a neutral reset, not "removed"', async () => {
    serve((url) => (url.endsWith('/group') ? json({ gid: 'G', did: 'dev00001', token: 't' }) : url.includes('/pull') ? json({ error: 'unauthorized', reason: 'group-gone' }, 401) : json({ ok: true })));
    await engine.startPairing();
    await engine.syncNow();
    expect(engine.useSync.getState().phase).toBe('reset');
    expect(await endedReason()).toBe('reset');
  });
  it('DNA installed here before joining leaves no orphan blob: the loser\'s packed genotypes are removed', async () => {
    const mine = await (await import('../db/blobs.ts')).blobs.put(new Uint8Array([1, 2, 3]), 'blob-mine');
    await repos.dnaGenotypes.setMain({ blobId: mine, markerCount: 1 } as never);
    const sk = randomBytes(32), keys = await deriveSyncKeys(sk);
    const code = 'ABCDEFGHJK', pk = await derivePairKeys(code);
    const blob = await sealPairBlob(pk, sk);
    const future = new Date(Date.now() + 60_000).toISOString();
    const remote = await sealPayload(keys, await recordId(keys, 'dnaGenotypes', 'main'), hlcFromIso(future, 'phone001'), { s: 'dnaGenotypes', i: 'main', v: 1, d: { id: 'main', blobId: 'blob-theirs', createdAt: future, updatedAt: future } });
    const theirBlob = await sealPayload(keys, await recordId(keys, 'blobs', 'blob-theirs'), hlcFromIso(future, 'phone001'), { s: 'blobs', i: 'blob-theirs', v: 1, b: 'AQID' });
    serve((url) => {
      if (url.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob });
      if (url.includes('/pull')) return json(url.includes('since=0') ? { entries: [{ ...remote, seq: 1, dev: 'phone001' }, { ...theirBlob, seq: 2, dev: 'phone001' }], cursor: 2, more: false, head: 2 } : { entries: [], cursor: 2, more: false, head: 2 });
      return json({ accepted: 0, rejected: [], seq: 0 });
    });
    await engine.joinWithCode(code);
    const { blobs } = await import('../db/blobs.ts');
    expect((await repos.dnaGenotypes.getMain())?.blobId).toBe('blob-theirs'); // the group's genotypes won
    expect(await blobs.get('blob-mine')).toBeUndefined();                    // our replaced blob is gone, not orphaned
  });
});

describe('synced settings (review #3)', () => {
  beforeEach(() => { stopPrefSync(); useSettings.setState({ pregnancy: 'off', waterGoalGlasses: null, sleepGoalMin: null, eatingWindow: { on: false } } as never); });

  it('person-level settings become per-key records; each key merges on its own', async () => {
    await startPrefSync();
    useSettings.getState().setPregnancy('pregnant');
    useSettings.getState().setWaterGoalGlasses(9);
    await new Promise((r) => setTimeout(r, 50));
    expect((await repos.settings.get('pref:pregnancy' as never) as any)?.value).toBe('pregnant');
    expect((await repos.settings.get('pref:waterGoal' as never) as any)?.value).toBe(9);
    // another device changes only the sleep goal; the water goal change here is untouched
    await repos.settings.put({ id: 'pref:sleepGoal', value: 450 } as never, { silent: true });
    await applyPrefs();
    expect(useSettings.getState().sleepGoalMin).toBe(450);
    expect(useSettings.getState().waterGoalGlasses).toBe(9);
    expect(useSettings.getState().pregnancy).toBe('pregnant');
    stopPrefSync();
  });
  it('a value set before sync existed is migrated once; defaults are never written', async () => {
    useSettings.setState({ pregnancy: 'trying' } as never);
    await startPrefSync();
    expect((await repos.settings.get('pref:pregnancy' as never) as any)?.value).toBe('trying');
    expect(await repos.settings.get('pref:waterGoal' as never)).toBeUndefined();
    stopPrefSync();
  });
  it('favourites are one record per food, so two devices adding different foods keep both', async () => {
    await toggleFavourite('apple');
    await repos.settings.put({ id: 'fav:pear', foodId: 'pear', on: true, at: new Date(Date.now() + 1000).toISOString() } as never, { silent: true }); // arrived from another device
    expect(await loadFavourites()).toEqual(['pear', 'apple']);
    await toggleFavourite('apple');
    expect(await loadFavourites()).toEqual(['pear']);
  });
  it('legacy favourites list in kv is migrated', async () => {
    await repos.kv.put({ id: 'food-favourites', value: JSON.stringify(['a', 'b']) } as never);
    expect((await loadFavourites()).sort()).toEqual(['a', 'b']);
    expect(await repos.kv.get('food-favourites')).toBeUndefined();
  });
});

describe('profile store never writes back a stale copy (review #4)', () => {
  it('saving after another device changed the profile keeps that change', async () => {
    await repos.profile.setMain({ goals: [], asked: {}, setupDoneAt: 'x' } as never);
    await useProfile.getState().load();
    await repos.profile.put({ ...(await repos.profile.getMain())!, goals: ['sleep'] } as never, { silent: true }); // remote edit applied by sync
    await useProfile.getState().save({ asked: { q: 'answered' } });
    expect((await repos.profile.getMain())?.goals).toEqual(['sleep']);
  });
});

describe('seeding waits for the first sync', () => {
  it('does not wait when sync is off', async () => {
    const t = Date.now();
    await engine.waitForFirstSync(5000);
    expect(Date.now() - t).toBeLessThan(500);
  });
});

void (null as unknown as SyncKeys);
