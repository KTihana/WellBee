import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
// @ts-expect-error express ships no types here
import express from 'express';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
// @ts-expect-error plain JS module, no types
import { createSyncRouter } from '../../../server/sync.js';
import { api, ApiError } from './api.ts';
import { formatHlc, hlcFromIso, observe, parseHlc, remoteWins, tick } from './hlc.ts';
import { derivePairKeys, formatCode, newPairCode, newPairSecret, normalizeCode, normalizeSecret, openPairBlob, sealPairBlob } from './pairing.ts';
import { deriveSyncKeys, newSyncKeyRaw, openPayload, recordId, sealPayload } from './records.ts';
import { clearDirty, enableTracking, getRec, listDirty, resetTrackerCache, setRemote } from './tracker.ts';
import { detectLabel } from './engine.ts';

beforeAll(() => { if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto }); });

describe('hybrid logical clock', () => {
  it('orders by wall time, then counter, then device', () => {
    const a = formatHlc({ wall: 1000, counter: 0 }, 'aaaaaaaa');
    expect(remoteWins(a, formatHlc({ wall: 1001, counter: 0 }, 'aaaaaaaa'))).toBe(true);
    expect(remoteWins(a, formatHlc({ wall: 1000, counter: 1 }, 'aaaaaaaa'))).toBe(true);
    expect(remoteWins(a, formatHlc({ wall: 1000, counter: 0 }, 'bbbbbbbb'))).toBe(true); // tie: device id decides, same winner everywhere
    expect(remoteWins(formatHlc({ wall: 1000, counter: 0 }, 'bbbbbbbb'), a)).toBe(false);
    expect(remoteWins(a, a)).toBe(false);
    expect(remoteWins(undefined, a)).toBe(true);
  });
  it('never goes backwards when the wall clock does', () => {
    let c = tick({ wall: 5000, counter: 0 }, 4000);
    expect(c).toEqual({ wall: 5000, counter: 1 });
    c = tick(c, 4000); expect(c.counter).toBe(2);
    expect(tick(c, 6000)).toEqual({ wall: 6000, counter: 0 });
  });
  it('moves past remote stamps it has seen, so later local edits win', () => {
    const local = observe({ wall: 1000, counter: 0 }, formatHlc({ wall: 9000, counter: 3 }, 'remote01'));
    expect(local).toEqual({ wall: 9000, counter: 3 });
    expect(tick(local, 2000).wall).toBe(9000);
    expect(parseHlc('nonsense')).toBeNull();
  });
  it('carries the counter into the wall clock instead of overflowing past 4 hex digits', () => {
    let c = { wall: 5000, counter: 0xfffe };
    c = tick(c, 1000); expect(c.counter).toBe(0xffff);
    const next = tick(c, 1000);
    expect(next).toEqual({ wall: 5001, counter: 0 });
    expect(formatHlc(next, 'devA1234') > formatHlc(c, 'devA1234')).toBe(true); // the later write still sorts later
    expect(parseHlc(formatHlc({ wall: 1, counter: 0x12345 }, 'devA1234'))).not.toBeNull(); // never 5 hex digits
  });
  it('ignores a remote clock far in the future when moving the local clock', () => {
    const now = 1_000_000_000_000;
    const far = formatHlc({ wall: now + 365 * 864e5, counter: 3 }, 'remote01');
    expect(observe({ wall: now, counter: 0 }, far, now)).toEqual({ wall: now, counter: 0 });
    const near = formatHlc({ wall: now + 60_000, counter: 3 }, 'remote01');
    expect(observe({ wall: now, counter: 0 }, near, now).wall).toBe(now + 60_000);
  });
  it('derives a stamp for pre-existing records from their own edit time', () => {
    expect(parseHlc(hlcFromIso('2026-11-10T10:00:00.000Z', 'devA1234'))?.wall).toBe(Date.parse('2026-11-10T10:00:00.000Z'));
  });
});

describe('records: sealed payloads', () => {
  it('round-trips and hides the store/id behind an HMAC id', async () => {
    const keys = await deriveSyncKeys(newSyncKeyRaw());
    const rid = await recordId(keys, 'moodLog', 'abc');
    expect(rid).not.toContain('abc');
    expect(await recordId(keys, 'moodLog', 'abc')).toBe(rid);
    const h = formatHlc({ wall: 1, counter: 0 }, 'devA1234');
    const e = await sealPayload(keys, rid, h, { s: 'moodLog', i: 'abc', v: 1, d: { note: 'secret-xyz' } });
    expect(JSON.stringify(e)).not.toContain('secret');
    expect((await openPayload(keys, e)).d).toEqual({ note: 'secret-xyz' });
  });
  it('rejects a wrong key, a moved record and a replayed version', async () => {
    const keys = await deriveSyncKeys(newSyncKeyRaw());
    const other = await deriveSyncKeys(newSyncKeyRaw());
    const h = formatHlc({ wall: 1, counter: 0 }, 'devA1234');
    const e = await sealPayload(keys, 'rid1', h, { s: 'waterLog', i: 'x', v: 1, t: 1 });
    await expect(openPayload(other, e)).rejects.toThrow();
    await expect(openPayload(keys, { ...e, rid: 'rid2' })).rejects.toThrow();
    await expect(openPayload(keys, { ...e, hlc: formatHlc({ wall: 2, counter: 0 }, 'devA1234') })).rejects.toThrow();
  });
});

describe('pairing crypto', () => {
  const FAST = 1000;
  it('codes are 10 typeable characters and normalise forgivingly; the link carries a 128-bit secret', () => {
    const c = newPairCode();
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
    expect(normalizeSecret(newPairSecret())).not.toBeNull();
    expect(newPairSecret()).toHaveLength(22);
    expect(normalizeSecret('short')).toBeNull();
    expect(normalizeCode(formatCode(c).toLowerCase())).toBe(c);
    expect(normalizeCode('ABC')).toBeNull();
    expect(normalizeCode('0OIL123456')).toBeNull();
  });
  it('the new device gets the sync key with the code, nothing without it', async () => {
    const sk = newSyncKeyRaw();
    const code = newPairCode();
    const mine = await derivePairKeys(code, FAST);
    const blob = await sealPairBlob(mine, sk);
    expect(JSON.stringify(blob)).not.toContain(Buffer.from(sk).toString('base64'));
    const theirs = await derivePairKeys(code, FAST);
    expect(theirs.pid).toBe(mine.pid);
    expect(Array.from(await openPairBlob(theirs, blob))).toEqual(Array.from(sk));
    const wrong = await derivePairKeys(code === 'AAAAAAAAAA' ? 'BBBBBBBBBB' : 'AAAAAAAAAA', FAST);
    expect(wrong.pid).not.toBe(mine.pid);
    await expect(openPairBlob({ pid: mine.pid, key: wrong.key }, blob)).rejects.toThrow();
  });
  it('the lookup id does not reveal the code or the key', async () => {
    const k = await derivePairKeys('ABCDEFGH', FAST);
    expect(k.pid).not.toContain('ABCDEFGH');
    expect(k.key.extractable).toBe(false);
  });
});

describe('device label', () => {
  it('names phone / laptop and browser from the user agent', () => {
    expect(detectLabel('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36')).toEqual({ kind: 'phone', browser: 'Chrome' });
    expect(detectLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15')).toEqual({ kind: 'laptop', browser: 'Safari' });
  });
});

describe('local tracking: stamps, tombstones, first-sync merge', () => {
  beforeEach(async () => { await deleteDatabase(); resetTrackerCache(); session.unlock(await importAesKey(randomBytes(32))); });

  it('does nothing until sync is on, then stamps writes and records deletes as tombstones', async () => {
    const before = await repos.waterLog.put({ date: '2026-11-08', ml: 250 });
    expect(await listDirty()).toEqual([]);
    const queued = await enableTracking('devA1234');
    expect(queued).toBe(1); // the pre-existing record is queued so the first sync merges it
    const d0 = await listDirty();
    expect(parseHlc(d0[0].rec.h)?.wall).toBe(Date.parse(before.updatedAt)); // stamped with its own edit time
    const e = await repos.waterLog.put({ date: '2026-11-08', ml: 300 });
    const h1 = (await getRec('waterLog', e.id))!.h;
    await repos.waterLog.remove(e.id);
    const rec = (await getRec('waterLog', e.id))!;
    expect(rec.t).toBe(1);
    expect(rec.h > h1).toBe(true);
    await clearDirty('waterLog', e.id, h1); // stale push result: the newer delete must stay queued
    expect((await listDirty()).some((x) => x.id === e.id)).toBe(true);
    await clearDirty('waterLog', e.id, rec.h);
    expect((await listDirty()).some((x) => x.id === e.id)).toBe(false);
  });

  it('remote writes applied silently are not echoed back; per-record last writer wins', async () => {
    await enableTracking('devA1234');
    const e = await repos.moodLog.put({ date: '2026-11-08', mood: 'ok', colour: '#fff', tags: [] });
    const local = (await getRec('moodLog', e.id))!.h;
    const older = formatHlc({ wall: 1000, counter: 0 }, 'devB1234');
    const newer = formatHlc({ wall: Date.now() + 60_000, counter: 0 }, 'devB1234');
    expect(remoteWins(local, older)).toBe(false);
    expect(remoteWins(local, newer)).toBe(true);
    await repos.moodLog.put({ ...e, mood: 'great' }, { keepTimestamps: true, silent: true });
    await setRemote('moodLog', e.id, newer, false);
    expect((await listDirty()).some((x) => x.id === e.id)).toBe(false);
    expect((await getRec('moodLog', e.id))!.h).toBe(newer);
  });

  it('kv and products never sync', async () => {
    await enableTracking('devA1234');
    await repos.kv.put({ key: 'x', value: 1 } as never);
    expect((await listDirty()).length).toBe(0);
    void getDb;
  });
});

describe('sync server', () => {
  let base = ''; let dir = '';
  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-sync-'));
    const app = express();
    app.use('/api/sync', createSyncRouter({ dir, pairTtlMs: 150, groupsPerMinute: 100 }));
    const srv = await new Promise<import('node:http').Server>((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    const realFetch = globalThis.fetch;
    globalThis.fetch = ((u: string, init?: RequestInit) => realFetch(String(u).startsWith('/') ? base + u : u, init)) as typeof fetch;
  });
  const entry = (rid: string, wall: number, dev = 'devA1234', ct = 'AAAA') => ({ rid, hlc: formatHlc({ wall, counter: 0 }, dev), iv: 'AAAAAAAAAAAAAAAA', ct });

  it('push/pull keeps the highest clock per record and pulls by cursor', async () => {
    const a = await api.createGroup();
    await api.push(a, [entry('r1', 100), entry('r2', 100)]);
    await api.push(a, [entry('r1', 50, 'devA1234', 'BBBB')]); // older: ignored
    await api.push(a, [entry('r2', 200, 'devA1234', 'CCCC')]);
    const p = await api.pull(a, 0);
    expect(p.entries.map((e) => [e.rid, e.ct]).sort()).toEqual([['r1', 'AAAA'], ['r2', 'CCCC']]);
    expect((await api.pull(a, p.cursor)).entries).toEqual([]);
    const s = fs.readFileSync(path.join(dir, a.gid, 'log.jsonl'), 'utf8');
    expect(s).not.toMatch(/token/);
  });
  it('tells apart a removed device from a forgotten group', async () => {
    const a = await api.createGroup(); const b = await api.createGroup();
    await api.removeDevice(a, b.did).catch(() => {});
    await expect(api.pull({ ...a, gid: 'does-not-exist-xyz' }, 0)).rejects.toMatchObject({ status: 401, reason: 'group-gone' });
    await expect(api.pull({ ...a, did: 'nodevice1' }, 0)).rejects.toMatchObject({ status: 401, reason: 'removed' });
  });
  it('rejects missing/wrong tokens and isolates groups', async () => {
    const a = await api.createGroup(); const b = await api.createGroup();
    await api.push(a, [entry('only-a', 1)]);
    await expect(api.pull({ ...a, token: 'nope' }, 0)).rejects.toBeInstanceOf(ApiError);
    expect((await api.pull(b, 0)).entries).toEqual([]);
  });
  it('pairing: single use, expires, and removed devices lose access', async () => {
    const a = await api.createGroup();
    await api.createPair(a, [{ pid: 'pid-one', blob: { iv: 'AAAA', ct: 'BBBB' } }, { pid: 'pid-one-long', blob: { iv: 'AAAA', ct: 'CCCC' } }]);
    const joined = await api.claim('pid-one');
    expect(joined.gid).toBe(a.gid); expect(joined.blob.ct).toBe('BBBB');
    await expect(api.claim('pid-one')).rejects.toMatchObject({ status: 404 });
    await expect(api.claim('pid-one-long')).rejects.toMatchObject({ status: 404 }); // claiming one way in removes the other
    await api.createPair(a, [{ pid: 'pid-two', blob: { iv: 'AAAA', ct: 'BBBB' } }]);
    await new Promise((r) => setTimeout(r, 250));
    await expect(api.claim('pid-two')).rejects.toMatchObject({ status: 404 });
    expect((await api.devices(a)).devices.length).toBe(2);
    await api.removeDevice(a, joined.did);
    await expect(api.pull(joined, 0)).rejects.toMatchObject({ status: 401 });
  });
  it('slows down code guessing', async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) { try { await api.claim(`guess-${i}`); } catch (e) { last = (e as ApiError).status; } }
    expect(last).toBe(429);
  });
  it('rejects a bad, oversize or far-future record per item and still accepts the rest', async () => {
    const a = await api.createGroup();
    const res = await api.push(a, [
      entry('good-1', 10),
      { rid: 'bad-hlc', hlc: 'nope', iv: 'AAAA', ct: 'AAAA' },
      entry('future', Date.now() + 5 * 864e5),
      entry('huge', 10, 'devA1234', 'A'.repeat(16 * 1024 * 1024 + 4)),
      entry('good-2', 11),
    ]);
    expect(res.accepted).toBe(2);
    expect(res.rejected.sort()).toEqual(['bad-hlc', 'future', 'huge']);
    expect(res.why).toMatchObject({ future: 'clock', huge: 'size', 'bad-hlc': 'invalid' });
    expect(Math.abs((res.now ?? 0) - Date.now())).toBeLessThan(5000); // the server's clock, so a device that is off can correct itself
    expect((await api.pull(a, 0)).entries.map((e) => e.rid).sort()).toEqual(['good-1', 'good-2']);
  });
  it('shows its LAN address to paired devices only (so a QR made on localhost still works on a phone)', async () => {
    const a = await api.createGroup();
    expect(Array.isArray((await api.lan(a)).hosts)).toBe(true);
    await expect(api.lan({ ...a, token: 'nope' })).rejects.toMatchObject({ status: 401 }); // needs a device token
    expect((await api.lan(a)).hosts.every((h) => !/^169\.254\./.test(h))).toBe(true);
  });
});

describe('sync server storage', () => {
  const call = async (r: express.Router) => {
    const app = express(); app.use('/api/sync', r);
    const srv = await new Promise<import('node:http').Server>((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    return { base: `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, close: () => srv.close() };
  };
  const post = (base: string, p: string, body: unknown, tok?: string) => fetch(`${base}/api/sync${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: JSON.stringify(body) });
  const e = (rid: string, wall: number) => ({ rid, hlc: formatHlc({ wall, counter: 0 }, 'devA1234'), iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAA' });

  it('recovers from a torn last log line: the next append is not lost after a restart', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-sync-torn-'));
    let s = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    const g = await (await post(s.base, '/group', {})).json() as { gid: string; did: string; token: string };
    const tok = `${g.gid}.${g.did}.${g.token}`;
    await post(s.base, '/push', { entries: [e('r1', 10)] }, tok);
    s.close();
    fs.appendFileSync(path.join(dir, g.gid, 'log.jsonl'), '{"seq":99,"rid":"torn'); // crash mid-append
    s = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    await post(s.base, '/push', { entries: [e('r2', 20)] }, tok);
    s.close();
    s = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    const pulled = await (await fetch(`${s.base}/api/sync/pull?since=0`, { headers: { Authorization: `Bearer ${tok}` } })).json() as { entries: { rid: string }[] };
    s.close();
    expect(pulled.entries.map((x) => x.rid).sort()).toEqual(['r1', 'r2']);
  });
  it('compacts a log that is mostly superseded versions', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-sync-compact-'));
    let s = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    const g = await (await post(s.base, '/group', {})).json() as { gid: string; did: string; token: string };
    const tok = `${g.gid}.${g.did}.${g.token}`;
    for (let i = 1; i <= 120; i++) await post(s.base, '/push', { entries: [e('same', i)] }, tok); // 120 versions of one record
    s.close();
    s = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    s.close();
    const lines = fs.readFileSync(path.join(dir, g.gid, 'log.jsonl'), 'utf8').split('\n').filter(Boolean);
    expect(lines.length).toBe(1);
  });
  it('forgets groups nobody has used for months, and never-used empty groups', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-sync-gc-'));
    const s = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    const g = await (await post(s.base, '/group', {})).json() as { gid: string; did: string; token: string };
    s.close();
    const mf = path.join(dir, g.gid, 'group.json');
    const meta = JSON.parse(fs.readFileSync(mf, 'utf8'));
    meta.createdAt = Date.now() - 200 * 864e5; for (const d of Object.values(meta.devices) as { lastSeen: number }[]) d.lastSeen = Date.now() - 200 * 864e5;
    fs.writeFileSync(mf, JSON.stringify(meta));
    const s2 = await call(createSyncRouter({ dir, gcIntervalMs: 0 }));
    s2.close();
    expect(fs.existsSync(path.join(dir, g.gid))).toBe(false);
  });
  it('group creation is limited by a count that garbage collection keeps from filling up', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-sync-cap-'));
    const s = await call(createSyncRouter({ dir, gcIntervalMs: 0, maxGroups: 2 }));
    const codes: number[] = [];
    for (let i = 0; i < 3; i++) codes.push((await post(s.base, '/group', {})).status);
    s.close();
    expect(codes).toEqual([200, 200, 429]);
  });
});
