import { open, seal } from '../crypto/aead.ts';
import { getDb } from './database.ts';
import { newId } from './ids.ts';
import { rowAad } from './repo.ts';
import { SCHEMA_VERSION, type EncRow } from './schema.ts';
import { session } from './session.ts';
import { markChanged } from '../sync/tracker.ts';

/**
 * Encrypted binary blobs (photos, packed DNA genotypes). Same row scheme as records, but `ct` is the raw
 * bytes encrypted directly (no JSON/base64 inflation). The MIME type lives in the owning entity.
 */
export const blobs = {
  async put(bytes: Uint8Array, id: string = newId(), opts: { silent?: boolean } = {}): Promise<string> {
    const sealed = await seal(session.key(), bytes, rowAad('blobs', id, SCHEMA_VERSION));
    const row: EncRow = { id, v: SCHEMA_VERSION, iv: sealed.iv, ct: sealed.ct, updatedAt: new Date().toISOString() };
    await (await getDb()).put('blobs', row);
    if (!opts.silent) await markChanged('blobs', id, false);
    return id;
  },
  async get(id: string): Promise<Uint8Array<ArrayBuffer> | undefined> {
    const row = (await (await getDb()).get('blobs', id)) as EncRow | undefined;
    if (!row) return undefined;
    return open(session.key(), { iv: row.iv as Uint8Array<ArrayBuffer>, ct: row.ct as Uint8Array<ArrayBuffer> }, rowAad('blobs', id, row.v));
  },
  async remove(id: string, opts: { silent?: boolean } = {}): Promise<void> {
    await (await getDb()).delete('blobs', id);
    if (!opts.silent) await markChanged('blobs', id, true);
  },
};
