import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey, seal } from '../crypto/aead.ts';
import { concat, randomBytes, toBase64, utf8 } from '../crypto/bytes.ts';
import { deriveKekBytes, TEST_KDF } from '../crypto/kdf.ts';
import { BACKUP_MAGIC, importBackup } from './backup.ts';
import { DbReplacedError, deleteDatabase, getDb } from './database.ts';
import { rowAad, unreadableRows } from './repo.ts';
import { repos } from './repos.ts';
import { DB_NAME, DB_VERSION, SCHEMA_VERSION } from './schema.ts';
import { LockedError, session } from './session.ts';

/** Privacy review (database.ts blocking, Repo.all, backup restore): repros from scratchpad repro/db.mjs as assertions. */
if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
const g = globalThis as unknown as Record<string, unknown>;
const deleteOther = () => new Promise<void>((res, rej) => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = () => res(); r.onerror = () => rej(r.error); });

beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
});
afterEach(() => { delete g.location; });

describe('another tab changes the database', () => {
  it('"Delete all data" in another tab: this tab closes, locks and reloads, and never recreates the database', async () => {
    const reload = vi.fn();
    g.location = { reload };
    await repos.waterLog.put({ date: '2026-11-08', ml: 250 } as never);
    await deleteOther();                                      // the other tab's delete is not blocked by this one
    expect(reload).toHaveBeenCalled();
    expect(session.isUnlocked()).toBe(false);
    await expect(getDb()).rejects.toBeInstanceOf(DbReplacedError);
    await expect(repos.waterLog.put({ date: '2026-11-08', ml: 1 } as never)).rejects.toBeTruthy();
    expect((await indexedDB.databases()).some((d) => d.name === DB_NAME)).toBe(false);
  });

  it('a failed open (newer version on disk) is not cached: the next call opens again', async () => {
    const newer = await openDB(DB_NAME, DB_VERSION + 1);
    newer.close();
    await expect(getDb()).rejects.toHaveProperty('name', 'VersionError');
    await deleteOther();
    await expect(getDb()).resolves.toBeTruthy();
  });
});

describe('Repo reads many rows', () => {
  it('a row that cannot be opened is left out and reported, not failing the whole store; locked still throws', async () => {
    await repos.waterLog.put({ id: 'ok', date: '2026-11-08', ml: 250 } as never);
    const other = await importAesKey(randomBytes(32)); // e.g. written by a stale tab under the old key
    const s = await seal(other, utf8(JSON.stringify({ id: 'bad', date: '2026-11-08', ml: 1 })), rowAad('waterLog', 'bad', SCHEMA_VERSION));
    await (await getDb()).put('waterLog', { id: 'bad', v: SCHEMA_VERSION, iv: s.iv, ct: s.ct, updatedAt: new Date().toISOString(), date: '2026-11-08' });
    expect((await repos.waterLog.all()).map((x) => x.id)).toEqual(['ok']);
    expect((await repos.waterLog.byDate('2026-11-08')).map((x) => x.id)).toEqual(['ok']);
    await vi.waitFor(async () => expect(await unreadableRows()).toEqual(['waterLog/bad']));
    session.lock();
    await expect(repos.waterLog.all()).rejects.toBeInstanceOf(LockedError);
  });
});

describe('backup restore checks the whole file first', () => {
  async function file(stores: Record<string, unknown[]>, code: string): Promise<Uint8Array> {
    const salt = randomBytes(16), kdf = { ...TEST_KDF, salt: toBase64(salt) };
    const key = await importAesKey(await deriveKekBytes(code, kdf, salt));
    const iv = randomBytes(12);
    const hb = utf8(JSON.stringify({ format: 'wellbee-backup', version: 1, schemaVersion: SCHEMA_VERSION, createdAt: new Date().toISOString(), kdf, iv: toBase64(iv), includesDna: false, counts: {} }));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: hb }, key, utf8(JSON.stringify({ stores, blobs: {} }))));
    const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, hb.length);
    return concat(utf8(BACKUP_MAGIC), len, hb, ct);
  }

  it('replace with an unknown store and a bad record: the rest is restored, they are reported, nothing is left half-done', async () => {
    await repos.waterLog.put({ id: 'here', date: '2026-11-01', ml: 100 } as never);
    const at = new Date().toISOString();
    const f = await file({
      futureStore: [{ id: 'x', createdAt: at, updatedAt: at }],
      waterLog: [{ id: 'nodate', ml: 5, createdAt: at, updatedAt: at }, { id: 'w1', date: '2026-11-08', ml: 300, createdAt: at, updatedAt: at }],
      moodLog: [{ id: 'm1', date: '2026-11-08', mood: 'calm', tags: [], createdAt: at, updatedAt: at }],
    }, 'correct horse');
    const h = await importBackup(f, 'correct horse', 'replace');
    expect(h.skipped).toEqual({ stores: ['futureStore'], records: 1 });
    expect((await repos.waterLog.all()).map((x) => x.id)).toEqual(['w1']);
    expect((await repos.moodLog.all()).map((x) => x.id)).toEqual(['m1']);
  });
});
