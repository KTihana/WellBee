import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import * as engine from '../../lib/sync/engine.ts';
import { hlcFromIso } from '../../lib/sync/hlc.ts';
import { derivePairKeys, newPairSecret, sealPairBlob } from '../../lib/sync/pairing.ts';
import { deriveSyncKeys, openPayload, recordId, sealPayload, type Payload } from '../../lib/sync/records.ts';
import { resetTrackerCache, setServerSkew } from '../../lib/sync/tracker.ts';

/**
 * Restart review round 4 (scratchpad vt4/restart-late): a device that was offline for days follows a Restart made on the phone.
 * Settings and pregnancy mode set on the phone AFTER the restart must survive; its old logs must never reach the server alive.
 */
const g = globalThis as unknown as Record<string, unknown>;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
const day = 864e5;

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  const ls = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => { ls.set(k, String(v)); }, removeItem: (k: string) => { ls.delete(k); }, clear: () => ls.clear() } });
  g.window = { addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
  g.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {}, documentElement: { dataset: {}, style: { setProperty() {} }, lang: 'en' }, querySelector: () => null };
  g.location = { origin: 'https://x', hostname: 'x', port: '', protocol: 'https:', hash: '' };
});
beforeEach(async () => {
  engine.stopSync(); setServerSkew(Date.now());
  await new Promise((r) => setTimeout(r, 20));
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});

interface Remote { store: string; id: string; d: unknown; at: string }
async function group(remote: Remote[]) {
  const sk = randomBytes(32), keys = await deriveSyncKeys(sk);
  const secret = newPairSecret(), blob = await sealPairBlob(await derivePairKeys(secret, 1), sk);
  const server = new Map<string, { rid: string; hlc: string; iv: string; ct: string; seq: number; dev: string }>();
  let seq = 0;
  for (const r of remote) {
    const rid = await recordId(keys, r.store, r.id);
    server.set(rid, { ...(await sealPayload(keys, rid, hlcFromIso(r.at, 'phone001'), { s: r.store, i: r.id, v: 1, d: r.d } as Payload)), seq: ++seq, dev: 'phone001' });
  }
  const pushed: Payload[] = [];
  g.fetch = async (url: string, init?: RequestInit) => {
    const u = String(url), body = init?.body ? JSON.parse(init.body as string) : {};
    if (u.endsWith('/claim')) return json({ gid: 'G', did: 'lap00001', token: 't', blob });
    if (u.endsWith('/push')) {
      for (const e of body.entries) { pushed.push(await openPayload(keys, e)); const c = server.get(e.rid); if (!c || c.hlc < e.hlc) server.set(e.rid, { ...e, seq: ++seq, dev: 'lap00001' }); }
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
  return { secret, get, pushed };
}

describe('Restart followed late', () => {
  it('an offline laptop follows a 5-day-old Restart: later settings and pregnancy mode survive, its old logs never go out alive', async () => {
    const { useSettings } = await import('../../store/settings');
    const { startPrefSync } = await import('../sync/prefs.ts');
    const { followRestart } = await import('./restart.ts');
    await startPrefSync();
    const old = new Date(Date.now() - 6 * day).toISOString();
    await repos.waterLog.put({ id: 'old-lap', date: '2026-11-01', ml: 250, createdAt: old, updatedAt: old } as never, { keepTimestamps: true });
    const T0 = Date.now() - 5 * day, after = (d: number) => new Date(T0 + d * day).toISOString();
    const t = await group([
      { store: 'settings', id: 'restart:at', at: new Date(T0).toISOString(), d: { id: 'restart:at', value: { at: T0 }, createdAt: after(0), updatedAt: after(0) } },
      { store: 'settings', id: 'pref:pregnancy', at: after(1), d: { id: 'pref:pregnancy', value: 'pregnant', createdAt: after(1), updatedAt: after(1) } },
      { store: 'settings', id: 'pref:waterGoal', at: after(1), d: { id: 'pref:waterGoal', value: 10, createdAt: after(1), updatedAt: after(1) } },
      { store: 'profile', id: 'main', at: after(1), d: { id: 'main', goals: ['cycle'], pregnancyMode: 'pregnant', asked: {}, setupDoneAt: after(-30), createdAt: after(-30), updatedAt: after(1) } },
      { store: 'waterLog', id: 'new-phone', at: after(2), d: { id: 'new-phone', date: '2026-11-08', ml: 250, createdAt: after(2), updatedAt: after(2) } },
    ]);
    expect(await engine.joinWithCode(t.secret)).toBe('ok');
    // the first cycle received (and followed) the Restart before it sent anything: the old entry only ever went out as a delete
    expect(t.pushed.filter((p) => p.s === 'waterLog' && p.i === 'old-lap' && !p.t)).toEqual([]);
    expect(await followRestart()).toBe(false); // already carried out inside that first cycle
    await new Promise((r) => setTimeout(r, 50));
    await engine.syncNow();
    expect(((await t.get('settings', 'pref:pregnancy'))?.d as { value: unknown }).value).toBe('pregnant');
    expect(((await t.get('settings', 'pref:waterGoal'))?.d as { value: unknown }).value).toBe(10);
    expect(((await t.get('profile', 'main'))?.d as { pregnancyMode: string }).pregnancyMode).toBe('pregnant');
    expect(useSettings.getState().pregnancy).toBe('pregnant');
    expect(useSettings.getState().waterGoalGlasses).toBe(10);
    const np = await t.get('waterLog', 'new-phone'), ol = await t.get('waterLog', 'old-lap');
    expect(np && !np.t).toBe(true);
    expect(!ol || ol.t === 1).toBe(true);
    expect(await repos.waterLog.get('old-lap')).toBeUndefined();
  });
});
