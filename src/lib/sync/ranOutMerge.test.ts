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

/** `ranOutAt` is a plain field of the shelf record: a used-up product on one device is used up on the other; the newest edit of the record wins. */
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

const prod = (at: string, extra: object = {}) => ({ id: 'p1', name: 'Gentle cleanser', type: 'cleanser', createdAt: at, updatedAt: at, ...extra });

describe('ranOutAt across devices', () => {
  it('a used-up product from the other device arrives and is off the shelf here', async () => {
    const at = new Date(Date.now() - 5_000).toISOString();
    const t = await group([{ store: 'skinShelf', id: 'p1', at, d: prod(at, { ranOutAt: '2026-11-12' }) }]);
    expect(await engine.joinWithCode(t.secret)).toBe('ok');
    expect(((await repos.skinShelf.get('p1')) as unknown as { ranOutAt?: string }).ranOutAt).toBe('2026-11-12');
  });
  it('used up here (newer) goes to the group; a newer "bought again" there clears it here', async () => {
    const old = new Date(Date.now() - 60_000).toISOString();
    const t = await group([{ store: 'hairShelf', id: 'p1', at: old, d: prod(old) }]);
    await repos.hairShelf.put({ ...prod(old), ranOutAt: '2026-11-12' } as never);
    expect(await engine.joinWithCode(t.secret)).toBe('ok');
    expect(((await t.get('hairShelf', 'p1'))?.d as { ranOutAt?: string }).ranOutAt).toBe('2026-11-12');
    const later = new Date(Date.now() + 30_000).toISOString();
    const t2 = await group([{ store: 'teethShelf', id: 'p2', at: later, d: { ...prod(later), id: 'p2', type: 'brush', openedOn: '2026-11-13' } }]);
    await repos.teethShelf.put({ ...prod(old), id: 'p2', type: 'brush', ranOutAt: '2026-11-12' } as never);
    engine.stopSync();
    expect(await engine.joinWithCode(t2.secret)).toBe('ok');
    expect(((await repos.teethShelf.get('p2')) as unknown as { ranOutAt?: string }).ranOutAt).toBeUndefined();
  });
});
