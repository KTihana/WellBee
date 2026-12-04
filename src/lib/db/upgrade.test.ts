import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey, seal } from '../crypto/aead.ts';
import { randomBytes, utf8 } from '../crypto/bytes.ts';
import { closeDb, deleteDatabase, getDb } from './database.ts';
import { runMigrations } from './migrations.ts';
import { rowAad } from './repo.ts';
import { repos } from './repos.ts';
import { DB_NAME, DB_VERSION, ENCRYPTED_STORES, PLAIN_STORES, SCHEMA_VERSION, STORE_NAMES, type StoreName } from './schema.ts';
import { session } from './session.ts';

if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });

/** The DB version in which each store first appeared. Stores not listed here are new in the current version (so absent from every older database). */
const ADDED: Partial<Record<StoreName, number>> = {
  profile: 2, calmLog: 3, activityLog: 4, bodyLog: 4, products: 5, skinShelf: 6, skinLog: 6, hairShelf: 7, hairLog: 7, goals: 8, experiments: 8,
  homeReadings: 9, ventLog: 10, screenings: 10, habitLog: 11, changes: 12, reflections: 13, healthLog: 14, medicalHistory: 14, visitPrep: 14,
  teethShelf: 15, teethLog: 15, practiceLog: 17, peptideSetup: 18, peptideLog: 18, mindLog: 19,
};
const BASE: StoreName[] = ['settings', 'foodLog', 'waterLog', 'workouts', 'sleepLog', 'moodLog', 'recipes', 'mealTemplates', 'routines', 'calendarItems', 'calendarCompletions', 'inventory', 'shoppingList', 'supplements', 'treatments', 'checkups', 'dreams', 'periods', 'cycleDays', 'labs', 'photos', 'dnaGenotypes', 'dnaProfile', 'blobs', 'kv'];
const addedIn = (s: StoreName) => ADDED[s] ?? (BASE.includes(s) ? 1 : DB_VERSION);

async function makeOld(version: number, key: CryptoKey, opts: { withoutTeeth?: boolean } = {}) {
  const db = await openDB(DB_NAME, version, {
    upgrade(d) {
      for (const s of PLAIN_STORES) d.createObjectStore(s);
      for (const s of STORE_NAMES) {
        if (addedIn(s) > version) continue;
        if (opts.withoutTeeth && (s === 'teethShelf' || s === 'teethLog')) continue; // the old mis-nested v15 step
        const st = d.createObjectStore(s, { keyPath: 'id' });
        if (ENCRYPTED_STORES[s].dateIndex) st.createIndex('date', 'date');
        st.createIndex('updatedAt', 'updatedAt');
      }
    },
  });
  const put = async (store: StoreName, rec: Record<string, unknown>) => {
    const sealed = await seal(key, utf8(JSON.stringify(rec)), rowAad(store, rec.id as string, SCHEMA_VERSION));
    const row: Record<string, unknown> = { id: rec.id, v: SCHEMA_VERSION, iv: sealed.iv, ct: sealed.ct, updatedAt: rec.updatedAt };
    if (ENCRYPTED_STORES[store].dateIndex) row.date = rec.date;
    await db.put(store, row);
  };
  const t = '2026-01-01T00:00:00.000Z';
  await put('waterLog', { id: 'w1', date: '2026-01-02', ml: 250, createdAt: t, updatedAt: t });
  await put('profile', { id: 'main', heightCm: 168, createdAt: t, updatedAt: t });
  await put('dnaGenotypes', { id: 'main', blobId: 'b1', createdAt: t, updatedAt: t });
  await put('labs', { id: 'l1', createdAt: t, updatedAt: t });
  await db.put('meta', { slots: ['x'] }, 'lock');
  db.close();
}

beforeEach(async () => { await closeDb(); await deleteDatabase(); });

describe('upgrading an older database keeps its rows and unlocks', () => {
  const versions = Array.from({ length: DB_VERSION - 9 }, (_, i) => 9 + i); // 9 .. DB_VERSION - 1
  for (const v of versions) {
    it(`v${v} -> v${DB_VERSION}`, async () => {
      const key = await importAesKey(randomBytes(32));
      await makeOld(v, key);
      session.unlock(key);
      const db = await getDb();                       // runs the upgrade
      for (const s of STORE_NAMES) expect(db.objectStoreNames.contains(s), s).toBe(true);
      await runMigrations();                           // what unlock does
      expect((await repos.waterLog.get('w1'))?.ml).toBe(250);
      expect((await repos.profile.getMain())?.heightCm).toBe(168);
      expect((await repos.dnaGenotypes.getMain())?.blobId).toBe('b1');
      expect(await repos.labs.get('l1')).toBeDefined();
      expect(await db.get('meta', 'lock')).toEqual({ slots: ['x'] });
      await repos.mindLog.put({ id: 'new', date: '2026-01-03' } as never);  // a store added later is usable
      expect(await repos.mindLog.get('new')).toBeDefined();
    });
  }
  it('a v14 database whose teeth stores were never created (the old mis-nested step) is healed', async () => {
    const key = await importAesKey(randomBytes(32));
    await makeOld(15, key, { withoutTeeth: true });
    session.unlock(key);
    const db = await getDb();
    expect(db.objectStoreNames.contains('teethLog')).toBe(true);
    await expect(runMigrations()).resolves.toBeTypeOf('number');
    expect((await repos.waterLog.get('w1'))?.ml).toBe(250);
  });
  it('migrations skip a store the database lacks instead of failing', async () => {
    const key = await importAesKey(randomBytes(32));
    session.unlock(key);
    const db = await getDb();
    db.close(); await closeDb();
    await expect(runMigrations()).resolves.toBeTypeOf('number');
  });
});
