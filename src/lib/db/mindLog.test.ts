import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { SYNC_STORES } from '../sync/tracker.ts';
import { LOG_STORES } from '../../features/restart/restart.ts';
import { closeDb, deleteDatabase, getDb } from './database.ts';
import { repos } from './repos.ts';
import { DB_NAME, DB_VERSION, ENCRYPTED_STORES, PLAIN_STORES, STORE_NAMES } from './schema.ts';
import { session } from './session.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('mindLog store (DB v19)', () => {
  it('is encrypted without a plain date index, synced, and in a restart', () => {
    expect(ENCRYPTED_STORES.mindLog).toEqual({ dateIndex: false });
    expect(SYNC_STORES).toContain('mindLog'); expect(LOG_STORES).toContain('mindLog');
    expect(DB_VERSION).toBeGreaterThanOrEqual(19);
  });
  for (const from of [10, 18]) {
    it(`unlock opens an existing v${from} database: mindLog is added, old rows stay`, async () => {
      await closeDb(); await deleteDatabase();
      const old = await openDB(DB_NAME, from, { upgrade(db) {
        for (const s of PLAIN_STORES) db.createObjectStore(s);
        for (const n of STORE_NAMES.filter((x) => x !== 'mindLog' && (from === 18 || !/peptide|practice|habit|health|medical|visit|teeth|reflections|changes/.test(x)))) { const st = db.createObjectStore(n, { keyPath: 'id' }); st.createIndex('updatedAt', 'updatedAt'); }
      } });
      await old.put('moodLog', { id: 'keep', v: 1, iv: new Uint8Array(12), ct: new Uint8Array(16), updatedAt: '2026-11-01T00:00:00Z' });
      old.close();
      const db = await getDb();
      expect(db.version).toBe(DB_VERSION);
      expect([...db.objectStoreNames]).toContain('mindLog');
      expect(await db.get('moodLog', 'keep')).toBeTruthy();
      const r = await repos.mindLog.put({ kind: 'energy', date: '2026-11-13', level: 4 } as never);
      expect((await repos.mindLog.get(r.id))?.level).toBe(4);
    });
  }
  it('keeps every tap as its own ciphertext row', async () => {
    const a = await repos.mindLog.put({ kind: 'social', date: '2026-11-13', time: '10:00', social: 'bit' } as never);
    await repos.mindLog.put({ kind: 'social', date: '2026-11-13', time: '18:00', social: 'lot' } as never);
    const raw = await (await getDb()).get('mindLog', a.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    expect((await repos.mindLog.all()).length).toBe(2);
  });
});
