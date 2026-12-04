import { open, seal } from '../crypto/aead.ts';
import { fromUtf8, utf8 } from '../crypto/bytes.ts';
import { getDb } from './database.ts';
import { SCHEMA_VERSION, STORE_NAMES, type EncRow, type StoreName } from './schema.ts';
import { session } from './session.ts';
import { rowAad } from './repo.ts';

/**
 * Record-level migrations. Records are encrypted, so they can only run while unlocked (right after unlock).
 * A step converts the decrypted JSON of ONE record from version n to n+1. `meta.schemaVersion` is the
 * highest version fully applied; the runner is idempotent and resumable (each row carries its own `v`).
 */
export type MigrationStep = (record: Record<string, unknown>, store: StoreName) => Record<string, unknown>;

/** steps[n] migrates a record from version n to n+1. Empty at v1. */
export const MIGRATIONS: Record<number, MigrationStep> = {};

export function migrateRecord(rec: Record<string, unknown>, store: StoreName, from: number, to = SCHEMA_VERSION, steps: Record<number, MigrationStep> = MIGRATIONS): Record<string, unknown> {
  for (let v = from; v < to; v++) {
    const step = steps[v];
    if (!step) throw new Error(`Missing migration ${v} -> ${v + 1} for ${store}`);
    rec = step(rec, store);
  }
  return rec;
}

export async function runMigrations(steps: Record<number, MigrationStep> = MIGRATIONS, target = SCHEMA_VERSION): Promise<number> {
  const db = await getDb();
  const key = session.key();
  let changed = 0;
  for (const name of STORE_NAMES) {
    if (name === 'blobs') continue; // raw bytes, not JSON
    if (!db.objectStoreNames.contains(name)) continue; // a missing store has no rows to migrate; never block unlock on it
    const rows: EncRow[] = await db.getAll(name);
    for (const row of rows) {
      if (row.v >= target) continue;
      let rec = JSON.parse(fromUtf8(await open(key, { iv: row.iv as Uint8Array<ArrayBuffer>, ct: row.ct as Uint8Array<ArrayBuffer> }, rowAad(name, row.id, row.v)))) as Record<string, unknown>;
      rec = migrateRecord(rec, name, row.v, target, steps);
      const sealed = await seal(key, utf8(JSON.stringify(rec)), rowAad(name, row.id, target));
      await db.put(name, { ...row, v: target, iv: sealed.iv, ct: sealed.ct });
      changed++;
    }
  }
  await db.put('meta', target, 'schemaVersion');
  return changed;
}
