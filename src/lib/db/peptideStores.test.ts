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

describe('peptide stores', () => {
  it('are encrypted without a plain date index, synced, in a restart, and DB_VERSION is at least 18', () => {
    for (const s of ['peptideSetup', 'peptideLog'] as const) { expect(ENCRYPTED_STORES[s]).toEqual({ dateIndex: false }); expect(SYNC_STORES).toContain(s); expect(LOG_STORES).toContain(s); }
    expect(DB_VERSION).toBeGreaterThanOrEqual(18);
  });
  it('unlock opens an existing v17 database (no peptide stores): they are added, old rows stay', async () => {
    await closeDb(); await deleteDatabase();
    const old = await openDB(DB_NAME, 17, { upgrade(db) {
      for (const s of PLAIN_STORES) db.createObjectStore(s);
      for (const n of STORE_NAMES.filter((x) => !x.startsWith('peptide'))) { const st = db.createObjectStore(n, { keyPath: 'id' }); st.createIndex('updatedAt', 'updatedAt'); }
    } });
    await old.put('moodLog', { id: 'keep', v: 1, iv: new Uint8Array(12), ct: new Uint8Array(16), updatedAt: '2026-11-01T00:00:00Z' });
    old.close();
    const db = await getDb();
    expect(db.version).toBe(DB_VERSION);
    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(['peptideSetup', 'peptideLog']));
    expect(await db.get('moodLog', 'keep')).toBeTruthy();
    const p = await repos.peptideSetup.put({ kind: 'peptide', preset: 'retatrutide', name: 'Retatrutide' } as never);
    expect((await repos.peptideSetup.get(p.id))?.kind).toBe('peptide');
  });
  it('keeps doses as ciphertext, one row per dose', async () => {
    const a = await repos.peptideLog.put({ kind: 'dose', peptideId: 'p', date: '2026-11-01', time: '08:00', mg: 2 } as never);
    await repos.peptideLog.put({ kind: 'dose', peptideId: 'p', date: '2026-11-08', time: '08:00', mg: 2 } as never);
    const raw = await (await getDb()).get('peptideLog', a.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    expect((await repos.peptideLog.all()).length).toBe(2);
  });
});
