import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { blobs } from '../db/blobs.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import type { Entity } from '../db/entities.ts';
import type { Repo } from '../db/repo.ts';
import { LogService } from '../log/service.ts';
import { hlcFromIso, parseHlc } from './hlc.ts';
import * as engine from './engine.ts';
import { derivePairKeys, newPairSecret, sealPairBlob } from './pairing.ts';
import { deriveSyncKeys, openPayload, recordId, sealPayload, type Payload, type SyncKeys } from './records.ts';
import { enableTracking, getProblems, getRec, listDirty, resetTrackerCache, setServerSkew } from './tracker.ts';

/**
 * Regressions from the third independent sync review (H1', H2, M1', M2, M3). Each test is the reviewer's repro
 * (scratchpad vt3/*.test.ts) turned into assertions. fetch is a small in-memory server with per-record last-writer-wins.
 */
const g = globalThis as unknown as Record<string, unknown>;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
/** Same as lib/log logService (that module pulls in i18n, which needs a DOM). */
const logService = (store: 'routines' | 'periods') => new LogService(repos[store] as unknown as Repo<Entity>);
const day = 864e5, iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  g.window = { addEventListener() {}, removeEventListener() {} };
  g.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {}, documentElement: {} };
  g.location = { origin: 'https://x', hostname: 'x', port: '', protocol: 'https:', hash: '' };
});
beforeEach(async () => {
  engine.stopSync(); setServerSkew(Date.now());
  await new Promise((r) => setTimeout(r, 20));
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});

interface Remote { store: string; id: string; d?: unknown; t?: 1; b?: string; at: string }
type Entry = { rid: string; hlc: string; iv: string; ct: string; seq: number; dev: string };

/** The group as it is on the server before this device joins (written by 'phone001'), plus a fake server for it. */
async function group(remote: Remote[]) {
  const sk = randomBytes(32), keys = await deriveSyncKeys(sk);
  const secret = newPairSecret(), pk = await derivePairKeys(secret, 1);
  const blob = await sealPairBlob(pk, sk);
  const server = new Map<string, Entry>();
  let seq = 0;
  const add = async (r: Remote, dev = 'phone001') => {
    const rid = await recordId(keys, r.store, r.id);
    const p = { s: r.store, i: r.id, v: 1, ...(r.t ? { t: 1 } : r.b !== undefined ? { b: r.b } : { d: r.d }) } as Payload;
    server.set(rid, { ...(await sealPayload(keys, rid, hlcFromIso(r.at, dev), p)), seq: ++seq, dev });
  };
  for (const r of remote) await add(r);
  const pushed: Payload[] = [];
  g.fetch = async (url: string, init?: RequestInit) => {
    const u = String(url), body = init?.body ? JSON.parse(init.body as string) : {};
    if (u.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob });
    if (u.endsWith('/group')) return json({ gid: 'G', did: 'lap00001', token: 't' });
    if (u.endsWith('/push')) {
      for (const e of body.entries) { pushed.push(await openPayload(keys, e).catch(() => ({ s: '?', i: '?', v: 0 }))); /* a group this device made has its own key */ const c = server.get(e.rid); if (!c || c.hlc < e.hlc) server.set(e.rid, { ...e, seq: ++seq, dev: 'lap00001' }); }
      return json({ accepted: body.entries.length, rejected: [], why: {}, now: Date.now(), seq });
    }
    if (u.includes('/pull')) {
      const since = Number(/since=(\d+)/.exec(u)![1]);
      const es = [...server.values()].filter((e) => e.seq > since).sort((a, b) => a.seq - b.seq);
      return json({ entries: es, cursor: es.length ? es[es.length - 1].seq : since, more: false, head: seq });
    }
    return json({ ok: true });
  };
  const get = async (store: string, id: string) => { const e = server.get(await recordId(keys, store, id)); return e ? openPayload(keys, e) : undefined; };
  return { secret, keys, get, pushed, add, server };
}

const phoneProfile = (at: string) => ({ id: 'main', goals: ['sleep', 'cycle'], allergies: ['nuts'], equipment: ['bands'], asked: { a: 'answered' }, bedTime: '22:30', wakeTime: '07:00', lastPeriodStart: '2026-10-20', createdAt: at, updatedAt: at, setupDoneAt: at });

describe("H1' profile merges by content, whichever device joined whom", () => {
  it('phone with a real profile scans the QR of a fresh laptop (laptop profile empty): nothing of hers is lost', async () => {
    const old = iso(30 * day);
    await repos.profile.put(phoneProfile(old) as never, { keepTimestamps: true });
    const t = await group([{ store: 'profile', id: 'main', at: iso(60_000), d: { id: 'main', goals: [], asked: {}, bedTime: '23:00', wakeTime: '07:00', setupDoneAt: iso(60_000), createdAt: iso(60_000), updatedAt: iso(60_000) } }]);
    expect(await engine.joinWithCode(t.secret)).toBe('ok');
    for (const p of [(await t.get('profile', 'main'))!.d as any, await repos.profile.getMain() as any]) {
      expect(p.goals).toEqual(['sleep', 'cycle']);
      expect(p.allergies).toEqual(['nuts']);
      expect(p.equipment).toEqual(['bands']);
      expect(p.lastPeriodStart).toBe('2026-10-20');
      expect(p.bedTime).toBe('22:30');            // her answer beats the laptop's default
      expect(p.asked).toEqual({ a: 'answered' });
    }
    // her own profile was never sent before the group's copy was read: every pushed version is already the merge
    for (const p of t.pushed.filter((x) => x.s === 'profile')) expect((p.d as any).goals).toEqual(['sleep', 'cycle']);
  });

  it('laptop that answered a goal in setup joins the phone: union of answers (join2-filled)', async () => {
    await repos.profile.setMain({ goals: ['energy'], asked: {}, setupDoneAt: new Date().toISOString() } as never);
    const old = iso(day);
    const t = await group([{ store: 'profile', id: 'main', at: old, d: phoneProfile(old) }]);
    expect(await engine.joinWithCode(t.secret)).toBe('ok');
    const srv = (await t.get('profile', 'main'))!.d as any;
    expect([...srv.goals].sort()).toEqual(['cycle', 'energy', 'sleep']);
    expect(srv.equipment).toEqual(['bands']);
    expect(srv.allergies).toEqual(['nuts']);
    expect(srv.asked).toEqual({ a: 'answered' });
    expect([...((await repos.profile.getMain())!.goals)].sort()).toEqual(['cycle', 'energy', 'sleep']);
  });

  it("laptop that chose 'Set up later' joins the phone: the phone's profile as it was (join2-later)", async () => {
    await repos.profile.setMain({ goals: [], asked: {}, bedTime: '23:00', setupDoneAt: new Date().toISOString() } as never);
    const old = iso(day);
    const t = await group([{ store: 'profile', id: 'main', at: old, d: phoneProfile(old) }]);
    await engine.joinWithCode(t.secret);
    const srv = (await t.get('profile', 'main'))!.d as any;
    expect(srv.goals).toEqual(['sleep', 'cycle']);
    expect(srv.bedTime).toBe('22:30');
    expect(srv.setupDoneAt).toBe(old);
  });

  it('the device that made the group sends its own profile in its first sync (after reading the empty group)', async () => {
    await repos.profile.setMain({ goals: ['sleep'], asked: {} } as never);
    await group([]);
    await engine.startPairing();
    await engine.syncNow();
    expect((await listDirty()).length).toBe(0);
    expect(await (await getDb()).get('meta', 'syncProfileMerged')).toBe(true);
    expect(engine.useSync.getState().phase).toBe('synced');
  });

  it('once merged, later profile edits from other devices are applied as they are (a removed allergy stays removed)', async () => {
    await repos.profile.setMain({ goals: ['sleep'], allergies: ['nuts', 'milk'], asked: {} } as never);
    const t = await group([]);
    await engine.joinWithCode(t.secret);
    expect(((await t.get('profile', 'main'))!.d as any).allergies).toEqual(['nuts', 'milk']);
    await t.add({ store: 'profile', id: 'main', at: new Date(Date.now() + 1000).toISOString(), d: { id: 'main', goals: ['sleep'], allergies: ['nuts'], asked: {}, createdAt: iso(0), updatedAt: iso(0) } });
    await engine.syncNow();
    expect((await repos.profile.getMain())!.allergies).toEqual(['nuts']);
  });
});

describe('H2 starter and default records never beat real data', () => {
  it('starters seeded on the laptop before it joined do not overwrite her edit or bring back a starter she deleted', async () => {
    await logService('routines').seed({ id: 'starter-leg', name: 'Leg day', steps: [{ title: 'default squat' }] } as never);
    await logService('routines').seed({ id: 'starter-full', name: 'Full body', steps: [] } as never);
    const t = await group([
      { store: 'routines', id: 'starter-leg', at: iso(day), d: { id: 'starter-leg', name: 'My leg day', steps: [{ title: 'EDITED by user' }], createdAt: iso(9 * day), updatedAt: iso(day) } },
      { store: 'routines', id: 'starter-full', at: iso(day), t: 1 },
    ]);
    await engine.joinWithCode(t.secret);
    expect(((await t.get('routines', 'starter-leg'))!.d as any).steps).toEqual([{ title: 'EDITED by user' }]);
    expect((await t.get('routines', 'starter-full'))!.t).toBe(1);
    expect((await repos.routines.get('starter-leg'))?.name).toBe('My leg day');
    expect(await repos.routines.get('starter-full')).toBeUndefined();
  });

  it('the real Fitness first-open seeding (features/fitness/seed.ts) uses the seed path', async () => {
    const { seedFitness } = await import('../../features/fitness/seed.ts');
    await seedFitness({ have: null, place: 'home', dna: null, pregnant: false });
    const starters = (await repos.routines.all()).filter((r) => r.id.startsWith('starter-'));
    expect(starters.length).toBeGreaterThan(1);
    for (const r of starters) expect(r.updatedAt).toBe(new Date(0).toISOString());
    const [edited, deleted] = starters;
    const t = await group([
      { store: 'routines', id: edited.id, at: iso(day), d: { ...edited, name: 'Mine', updatedAt: iso(day) } },
      { store: 'routines', id: deleted.id, at: iso(day), t: 1 },
    ]);
    await engine.joinWithCode(t.secret);
    expect(((await t.get('routines', edited.id))!.d as any).name).toBe('Mine');
    expect((await t.get('routines', deleted.id))!.t).toBe(1);
    expect(await repos.routines.get(deleted.id)).toBeUndefined();
  });

  it('a starter deleted here before pairing stays deleted when the other device seeded it too', async () => {
    await logService('routines').seed({ id: 'starter-full', name: 'Full body', steps: [] } as never);
    await repos.routines.remove('starter-full'); // sync is off: only the fact of the delete is remembered
    expect(await logService('routines').seed({ id: 'starter-full', name: 'Full body', steps: [] } as never)).toBeNull();
    const t = await group([{ store: 'routines', id: 'starter-full', at: new Date(0).toISOString(), d: { id: 'starter-full', name: 'Full body', steps: [], createdAt: iso(0), updatedAt: new Date(0).toISOString() } }]);
    await engine.joinWithCode(t.secret);
    expect(await repos.routines.get('starter-full')).toBeUndefined();
    expect((await t.get('routines', 'starter-full'))!.t).toBe(1);
  });

  it('seeding after pairing skips a starter the group deleted, and a seed ranks below everything', async () => {
    const t = await group([{ store: 'routines', id: 'starter-full', at: iso(day), t: 1 }]);
    await engine.joinWithCode(t.secret);
    expect(await logService('routines').seed({ id: 'starter-full', name: 'Full body', steps: [] } as never)).toBeNull();
    expect(await repos.routines.get('starter-full')).toBeUndefined();
    await logService('routines').seed({ id: 'starter-leg', name: 'Leg day', steps: [] } as never);
    expect(parseHlc((await getRec('routines', 'starter-leg'))!.h)!.wall).toBe(0);
    await logService('routines').update('starter-leg', { name: 'Mine' } as never); // her edit: a real stamp
    expect(parseHlc((await getRec('routines', 'starter-leg'))!.h)!.wall).toBeGreaterThan(Date.now() - 60_000);
  });

  it('a seeded record that existed before pairing is stamped wall 0 when sync is switched on', async () => {
    await logService('periods').seed({ id: 'seed-period-2026-10-20', start: '2026-10-20' } as never);
    await enableTracking('dev00001');
    expect(parseHlc((await getRec('periods', 'seed-period-2026-10-20'))!.h)!.wall).toBe(0);
  });
});

describe("M1' a server clock can never push this device's stamps into the future", () => {
  it('a server claiming +50 years is ignored; a stored clock far ahead comes back to real time', async () => {
    const t = await group([]);
    await engine.joinWithCode(t.secret);
    setServerSkew(Date.now() + 50 * 365 * day);
    await repos.waterLog.put({ id: 'w1', date: '2026-11-10', ml: 250 } as never);
    expect(parseHlc((await getRec('waterLog', 'w1'))!.h)!.wall).toBeLessThan(Date.now() + 60_000);
    await (await getDb()).put('meta', { wall: Date.now() + 50 * 365 * day, counter: 3 }, 'syncClock'); // state persisted by an older build
    await repos.waterLog.put({ id: 'w2', date: '2026-11-10', ml: 250 } as never);
    expect(parseHlc((await getRec('waterLog', 'w2'))!.h)!.wall).toBeLessThan(Date.now() + 60_000);
  });
  it('a server behind this device corrects it by at most a day', async () => {
    const t = await group([]);
    await engine.joinWithCode(t.secret);
    setServerSkew(Date.now() - 30 * day);
    await repos.waterLog.put({ id: 'w3', date: '2026-11-10', ml: 250 } as never);
    expect(parseHlc((await getRec('waterLog', 'w3'))!.h)!.wall).toBeGreaterThan(Date.now() - day - 60_000);
  });
  it('a new version always ranks above the one it replaces, even when that one came from a device a little ahead', async () => {
    const t = await group([{ store: 'waterLog', id: 'wr', at: new Date(Date.now() + 30 * 60_000).toISOString(), d: { id: 'wr', date: '2026-11-10', ml: 100, createdAt: iso(0), updatedAt: iso(0) } }]);
    await engine.joinWithCode(t.secret);
    const theirs = (await getRec('waterLog', 'wr'))!.h;
    await repos.waterLog.put({ ...(await repos.waterLog.get('wr'))!, ml: 300 });
    expect((await getRec('waterLog', 'wr'))!.h > theirs).toBe(true);
  });
});

describe('M2 clock refusals heal at once and keep deletes', () => {
  async function refusingServer(t: Awaited<ReturnType<typeof group>>, refuse: (e: { hlc: string }) => 'clock' | 'size' | null) {
    const pushes: { hlc: string; p: Payload }[][] = [];
    g.fetch = async (url: string, init?: RequestInit) => {
      const u = String(url), body = init?.body ? JSON.parse(init.body as string) : {};
      if (u.endsWith('/push')) {
        pushes.push(await Promise.all(body.entries.map(async (e: any) => ({ hlc: e.hlc, p: await openPayload(t.keys, e) }))));
        const bad = body.entries.filter((e: any) => refuse(e));
        return json({ accepted: body.entries.length - bad.length, rejected: bad.map((e: any) => e.rid), why: Object.fromEntries(bad.map((e: any) => [e.rid, refuse(e)])), now: Date.now(), seq: 1 });
      }
      if (u.includes('/pull')) return json({ entries: [], cursor: 0, more: false, head: 0 });
      return json({ ok: true });
    };
    return pushes;
  }

  it('records stamped while the clock was 2 h fast are stamped again from real time on the first refusal', async () => {
    const t = await group([]);
    await engine.joinWithCode(t.secret);
    const real = Date.now;
    Date.now = () => real() + 2 * 3600e3;
    try { await repos.waterLog.put({ id: 'wf', date: '2026-11-10', ml: 250 } as never); } finally { Date.now = real; } // then NTP fixes the clock
    const pushes = await refusingServer(t, (e) => (Number(e.hlc.slice(0, 14)) > Date.now() + 3600e3 ? 'clock' : null));
    await engine.syncNow();
    expect(engine.useSync.getState().phase).toBe('synced');
    expect((await listDirty()).length).toBe(0);
    expect(parseHlc((await getRec('waterLog', 'wf'))!.h)!.wall).toBeLessThan(Date.now() + 60_000);
    expect(pushes.length).toBe(2); // refused once, accepted right after
  });

  it('"Try again" on a refused delete sends a delete, not the record', async () => {
    const t = await group([]);
    await engine.joinWithCode(t.secret);
    await repos.waterLog.put({ id: 'wd', date: '2026-11-10', ml: 250 } as never);
    await engine.syncNow();
    await repos.waterLog.remove('wd');
    let refuse = true;
    const pushes = await refusingServer(t, () => (refuse ? 'size' : null));
    await engine.syncNow();
    expect(await getProblems()).toEqual(['waterLog/wd']);
    refuse = false;
    await engine.retrySync();
    expect(pushes.at(-1)!.find((x) => x.p.i === 'wd')!.p.t).toBe(1);
    expect((await getRec('waterLog', 'wd'))!.t).toBe(1);
    expect(engine.useSync.getState().phase).toBe('synced');
  });
});

describe('M3 a genotype blob is removed only once the one in use is here', () => {
  it("the group's newer genotype record arrives without its blob: this device keeps its own blob and sends no delete", async () => {
    const L = await blobs.put(new Uint8Array([1, 2, 3, 4, 5]));
    await repos.dnaGenotypes.setMain({ packing: 'wb-genotypes-v1', snpCount: 1, source: 'import', blobId: L } as never);
    const t = await group([{ store: 'dnaGenotypes', id: 'main', at: new Date(Date.now() + 60_000).toISOString(), d: { id: 'main', packing: 'wb-genotypes-v1', snpCount: 9, source: 'import', blobId: 'REMOTE-BLOB', createdAt: iso(0), updatedAt: iso(0) } }]);
    await engine.joinWithCode(t.secret);
    expect((await repos.dnaGenotypes.getMain())?.blobId).toBe('REMOTE-BLOB');
    expect(await blobs.get(L)).toBeDefined();
    expect((await t.get('blobs', L))?.t).toBeUndefined();
    // the blob arrives later: now the old one goes
    await t.add({ store: 'blobs', id: 'REMOTE-BLOB', at: new Date(Date.now() + 60_000).toISOString(), b: 'AQID' });
    await engine.syncNow();
    expect(await blobs.get('REMOTE-BLOB')).toBeDefined();
    expect(await blobs.get(L)).toBeUndefined();
    expect((await t.get('blobs', L))?.t).toBe(1);
  });

  it("ours beats the group's genotypes but our blob was refused: the group's blob is kept", async () => {
    const t = await group([
      { store: 'blobs', id: 'THEIRS', at: iso(day), b: 'AQID' },
      { store: 'dnaGenotypes', id: 'main', at: iso(day), d: { id: 'main', blobId: 'THEIRS', createdAt: iso(day), updatedAt: iso(day) } },
    ]);
    const L = await blobs.put(new Uint8Array([9, 9]));
    await repos.dnaGenotypes.setMain({ blobId: L } as never); // newer than the group's
    const base = g.fetch as (u: string, i?: RequestInit) => Promise<Response>;
    let mineRid = '';
    g.fetch = async (url: string, init?: RequestInit) => {
      if (String(url).endsWith('/push')) {
        mineRid ||= await recordId(t.keys, 'blobs', L);
        const body = JSON.parse(init!.body as string);
        const ok = body.entries.filter((e: any) => e.rid !== mineRid);
        await base(url, { ...init, body: JSON.stringify({ entries: ok }) });
        const refused = body.entries.filter((e: any) => e.rid === mineRid).map((e: any) => e.rid);
        return json({ accepted: ok.length, rejected: refused, why: Object.fromEntries(refused.map((r: string) => [r, 'size'])), now: Date.now(), seq: 1 });
      }
      return base(url, init);
    };
    await engine.joinWithCode(t.secret);
    expect((await repos.dnaGenotypes.getMain())?.blobId).toBe(L);
    expect(await blobs.get('THEIRS')).toBeDefined();
    expect((await t.get('blobs', 'THEIRS'))?.t).toBeUndefined();
  });
});



describe('"Add a device" never makes a second group', () => {
  it('two quick taps, or a tap after sync restarted (lock / reload), reuse the one group', async () => {
    await group([]);
    const base = g.fetch as (u: string, i?: RequestInit) => Promise<Response>;
    let made = 0;
    g.fetch = async (url: string, init?: RequestInit) => { if (String(url).endsWith('/group')) made++; return base(url, init); };
    await Promise.all([engine.startPairing(), engine.startPairing()]);
    expect(made).toBe(1);
    engine.stopSync(); // what a lock or a re-mounted sync runner does: the pairing stays stored, the connection is dropped
    await engine.startPairing();
    expect(made).toBe(1);
  });
});

void (null as unknown as SyncKeys);
