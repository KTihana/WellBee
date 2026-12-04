import { openDB, type IDBPDatabase } from 'idb';
import { SAMPLE_DB_NAME, isSampleMode } from '../sample/mode.ts';
import { session } from './session.ts';
import { DB_NAME, DB_VERSION, ENCRYPTED_STORES, PLAIN_STORES, STORE_NAMES } from './schema.ts';

/** The real database, or the separate sample one while Sample data mode is on (never both). */
export const dbName = (): string => (isSampleMode() ? SAMPLE_DB_NAME : DB_NAME);
let dbPromise: Promise<IDBPDatabase> | null = null;
/** Set when another tab deleted or upgraded the database under this one: this tab never opens it again (it reloads). */
let replaced = false;

export class DbReplacedError extends Error {
  constructor() { super('WellBee was changed in another tab; reload to continue'); this.name = 'DbReplacedError'; }
}

/**
 * Another tab deletes the database ("Delete all data") or opens it with a newer app version. This tab must not reopen it: it would
 * recreate a deleted database and write rows under the old key, or keep failing on the version. So it closes, locks (the key is
 * dropped) and reloads; until then every getDb() fails.
 */
function stepAside(): void {
  replaced = true;
  const p = dbPromise; dbPromise = null;
  void p?.then((d) => d.close(), () => {});
  session.lock();
  const loc = (globalThis as { location?: { reload?: () => void } }).location;
  if (typeof loc?.reload === 'function') loc.reload();
}

export function getDb(): Promise<IDBPDatabase> {
  if (replaced) return Promise.reject(new DbReplacedError());
  dbPromise ??= openDB(dbName(), DB_VERSION, {
    blocking() { stepAside(); },
    terminated() { stepAside(); },
    upgrade(db, oldVersion) {
      // Structural migrations only (stores/indexes). Add `if (oldVersion < 2) {...}` blocks as the schema grows.
      if (oldVersion < 1) {
        for (const s of PLAIN_STORES) db.createObjectStore(s);
        for (const name of STORE_NAMES) {
          const store = db.createObjectStore(name, { keyPath: 'id' });
          if (ENCRYPTED_STORES[name].dateIndex) store.createIndex('date', 'date');
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v2: `profile` store (first-launch setup answers).
      if (oldVersion >= 1 && oldVersion < 2) {
        const store = db.createObjectStore('profile', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v3: `calmLog` store (calm moments: breathing, grounding, ...).
      if (oldVersion >= 1 && oldVersion < 3 && !db.objectStoreNames.contains('calmLog')) {
        const store = db.createObjectStore('calmLog', { keyPath: 'id' });
        store.createIndex('date', 'date');
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v4: `activityLog` (steps, Zone 2 minutes) and `bodyLog` (weight, measurements).
      if (oldVersion >= 1 && oldVersion < 4) {
        for (const name of ['activityLog', 'bodyLog'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('date', 'date');
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v5: `products` (scanned barcode products, cached on this device).
      if (oldVersion >= 1 && oldVersion < 5 && !db.objectStoreNames.contains('products')) {
        const store = db.createObjectStore('products', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v6: Skincare (`skinShelf` products, `skinLog` swaps and check-ins).
      if (oldVersion >= 1 && oldVersion < 6) {
        for (const name of ['skinShelf', 'skinLog'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v7: Hair care (`hairShelf` products, `hairLog` settings, edited routines, skips and check-ins).
      if (oldVersion >= 1 && oldVersion < 7) {
        for (const name of ['hairShelf', 'hairLog'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v8: personal goals with milestones (`goals`) and personal experiments with their daily ticks (`experiments`).
      if (oldVersion >= 1 && oldVersion < 8) {
        for (const name of ['goals', 'experiments'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v9: home readings (`homeReadings`: blood pressure and blood sugar she measures herself).
      if (oldVersion >= 1 && oldVersion < 9 && !db.objectStoreNames.contains('homeReadings')) {
        const store = db.createObjectStore('homeReadings', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v10: Mind (`ventLog`: private journal entries, `screenings`: monthly PHQ-2 / GAD-2 results). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 10) {
        for (const name of ['ventLog', 'screenings'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v11: Habits (`habitLog`: cannabis, alcohol, caffeine, painkillers, late screens, day tags; one row per tap). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 11 && !db.objectStoreNames.contains('habitLog')) {
        const store = db.createObjectStore('habitLog', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v12: `changes` (append-only dated history of current-state records: weight, medicines, supplements, routines, goals, check-ups, profile). Never pruned.
      if (oldVersion >= 1 && oldVersion < 12 && !db.objectStoreNames.contains('changes')) {
        const store = db.createObjectStore('changes', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v13: Mind weekly reflection (`reflections`: six statements answered each week, every week kept). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 13 && !db.objectStoreNames.contains('reflections')) {
        const store = db.createObjectStore('reflections', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v14: doctor trackers (`healthLog`: symptoms, sick days, digestion; `medicalHistory`: diagnoses, surgeries, allergies, vaccines, family; `visitPrep`: questions and visit notes). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 14) {
        for (const name of ['healthLog', 'medicalHistory', 'visitPrep'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v15: Teeth & gums (`teethShelf` products, `teethLog`: routine edits, every tick with its time, gum checks, dentist visits). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 15) {
        for (const name of ['teethShelf', 'teethLog'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v17: Mind practices (`practiceLog`: meditation and cold shower sessions with their real time). No plain date index: only ciphertext. (The self-heal loop below would create it too.)
      if (oldVersion >= 1 && oldVersion < 17 && !db.objectStoreNames.contains('practiceLog')) {
        const store = db.createObjectStore('practiceLog', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // v18: Peptides (`peptideSetup`: her peptides and vials, `peptideLog`: every dose and side-effect check, one row each). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 18) {
        for (const name of ['peptideSetup', 'peptideLog'] as const) {
          if (db.objectStoreNames.contains(name)) continue;
          const store = db.createObjectStore(name, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
      // v19: Mind phase 2 (`mindLog`: energy, social contact, cycle mood, hard moments, "did it help", good things, burnout check; one row each). No plain date index: only ciphertext.
      if (oldVersion >= 1 && oldVersion < 19 && !db.objectStoreNames.contains('mindLog')) {
        const store = db.createObjectStore('mindLog', { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      // Self-heal (v16): any encrypted store the schema lists but this database lacks is created, so a skipped or
      // mis-nested version step can never leave the app unable to unlock. Never deletes or touches existing stores.
      for (const name of STORE_NAMES) {
        if (db.objectStoreNames.contains(name)) continue;
        const store = db.createObjectStore(name, { keyPath: 'id' });
        if (ENCRYPTED_STORES[name].dateIndex) store.createIndex('date', 'date');
        store.createIndex('updatedAt', 'updatedAt');
      }
    },
  }).catch((e: unknown) => {
    dbPromise = null; // a failed open (e.g. VersionError: a newer app version upgraded it) is not cached: the next call tries again
    throw e;
  });
  return dbPromise;
}

/** Close the open handle (a page reload does this by itself; tests use it to "reload"). Deletes nothing. */
export async function closeDb(): Promise<void> { if (dbPromise) { const p = dbPromise; dbPromise = null; await p.then((d) => d.close(), () => {}); } }

/** Test helper / "delete all data". Closes and removes the whole database. */
export async function deleteDatabase(): Promise<void> {
  replaced = false;
  if (dbPromise) { const p = dbPromise; dbPromise = null; await p.then((d) => d.close(), () => {}); }
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(dbName());
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
    r.onblocked = () => res();
  });
}
