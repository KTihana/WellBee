import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import * as engine from './engine.ts';
import { hlcFromIso } from './hlc.ts';
import { derivePairKeys, newPairSecret, sealPairBlob } from './pairing.ts';
import { deriveSyncKeys, openPayload, recordId, sealPayload, type Payload } from './records.ts';
import { getProblems, listDirty, resetTrackerCache, setServerSkew } from './tracker.ts';

/** Sync review round 5: one received record this app cannot store must never stop the rest, nor this device's own edits going out. */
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

describe('a bad received record', () => {
  it('a dated record without a date is skipped and listed; later records apply and local edits still go out', async () => {
    await repos.waterLog.put({ id: 'mine', date: '2026-11-09', ml: 250 } as never); // made here before pairing
    const at = new Date(Date.now() - 60_000).toISOString();
    const t = await group([
      { store: 'waterLog', id: 'bad', at, d: { id: 'bad', ml: 100, createdAt: at, updatedAt: at } },               // no date: cannot be stored
      { store: 'waterLog', id: 'good', at, d: { id: 'good', date: '2026-11-08', ml: 300, createdAt: at, updatedAt: at } },
    ]);
    expect(await engine.joinWithCode(t.secret)).toBe('ok');
    expect(t.pushed.some((p) => p.s === 'waterLog' && p.i === 'mine' && !p.t)).toBe(true);
    expect(await listDirty()).toEqual([]);
    expect(await repos.waterLog.get('good')).toBeDefined();
    expect(await repos.waterLog.get('bad')).toBeUndefined();
    expect(await getProblems()).toEqual(['waterLog/bad']);
    expect(engine.useSync.getState().phase).toBe('error');
    // a later edit here also goes out
    await repos.waterLog.put({ id: 'later', date: '2026-11-10', ml: 200 } as never);
    await engine.syncNow();
    expect(t.pushed.some((p) => p.i === 'later')).toBe(true);
  });
});
