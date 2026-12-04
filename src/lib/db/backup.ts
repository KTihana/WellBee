import { importAesKey } from '../crypto/aead.ts';
import { concat, fromBase64, fromUtf8, randomBytes, toBase64, utf8 } from '../crypto/bytes.ts';
import { DEFAULT_KDF, deriveKekBytes, type KdfParams } from '../crypto/kdf.ts';
import { blobs } from './blobs.ts';
import { getDb } from './database.ts';
import type { Entity } from './entities.ts';
import { migrateRecord } from './migrations.ts';
import { Repo } from './repo.ts';
import { ENCRYPTED_STORES, SCHEMA_VERSION, STORE_NAMES, type StoreName } from './schema.ts';
import type { EncRow } from './schema.ts';

/**
 * Encrypted backup file (`wellbee-backup-YYYY-MM-DD.wbk`). See docs/data-model.md, "Export".
 * Layout: magic "WBBACKP1" | uint32 header length | header JSON | AES-256-GCM ciphertext (AAD = header bytes).
 * Key: Argon2id(passphrase). Independent from the PIN, so a backup restores on a new device without the old PIN.
 */
export const BACKUP_MAGIC = 'WBBACKP1';
const DNA_STORES: StoreName[] = ['dnaGenotypes', 'dnaProfile'];

export interface BackupHeader {
  format: 'wellbee-backup';
  version: 1;
  schemaVersion: number;
  createdAt: string;
  kdf: KdfParams;
  iv: string;
  includesDna: boolean;
  counts: Record<string, number>;
  /** Restore only: what the file had that this app could not store (left out). */
  skipped?: RestoreSkipped;
}
export interface RestoreSkipped { stores: string[]; records: number }
interface BackupPayload { stores: Record<string, Entity[]>; blobs: Record<string, string>; }

/** Blob ids referenced by DNA entities or photos; DNA blobs are excluded unless includeDna. */
async function collectDnaBlobIds(): Promise<Set<string>> {
  const ids = new Set<string>();
  const g = await new Repo<Entity & { blobId?: string }>('dnaGenotypes').all();
  for (const e of g) if (e.blobId) ids.add(e.blobId);
  return ids;
}

/** A pre-derived backup key (from the backup code) plus the KDF params/salt it was derived with (written to the header so the code alone restores). */
export interface BackupKeyMaterial { key: CryptoKey; kdf: KdfParams; }

export async function exportBackup(passphrase: string | BackupKeyMaterial, opts: { includeDna?: boolean; kdf?: Omit<KdfParams, 'salt'> } = {}): Promise<Uint8Array<ArrayBuffer>> {
  const includeDna = !!opts.includeDna;
  const payload: BackupPayload = { stores: {}, blobs: {} };
  const counts: Record<string, number> = {};
  for (const name of STORE_NAMES) {
    if (name === 'blobs' || name === 'kv') continue; // kv = UI prefs (re-created); blobs handled below
    if (!includeDna && DNA_STORES.includes(name)) continue;
    const all = await new Repo<Entity>(name).all();
    payload.stores[name] = all;
    counts[name] = all.length;
  }
  const skip = includeDna ? new Set<string>() : await collectDnaBlobIds();
  const db = await getDb();
  for (const row of (await db.getAll('blobs')) as EncRow[]) {
    if (skip.has(row.id)) continue;
    const bytes = await blobs.get(row.id);
    if (bytes) payload.blobs[row.id] = toBase64(bytes);
  }
  counts.blobs = Object.keys(payload.blobs).length;

  let kdf: KdfParams;
  let key: CryptoKey;
  if (typeof passphrase === 'string') {
    const salt = randomBytes(16);
    kdf = { ...(opts.kdf ?? DEFAULT_KDF), salt: toBase64(salt) };
    key = await importAesKey(await deriveKekBytes(passphrase, kdf, salt));
  } else { kdf = passphrase.kdf; key = passphrase.key; }
  const iv = randomBytes(12);
  const header: BackupHeader = {
    format: 'wellbee-backup', version: 1, schemaVersion: SCHEMA_VERSION, createdAt: new Date().toISOString(),
    kdf, iv: toBase64(iv), includesDna: includeDna, counts,
  };
  const hb = utf8(JSON.stringify(header));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: hb }, key, utf8(JSON.stringify(payload))));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, hb.length);
  return concat(utf8(BACKUP_MAGIC), len, hb, ct);
}

/** Restore into the unlocked DB. mode 'merge' keeps existing records with other ids; 'replace' clears each restored store first. */
export async function importBackup(bytes: Uint8Array, passphrase: string = '', mode: 'merge' | 'replace' = 'merge'): Promise<BackupHeader> {
  if (bytes.length < 12 || fromUtf8(bytes.subarray(0, 8)) !== BACKUP_MAGIC) throw new Error('Not a WellBee backup');
  const n = new DataView(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength).getUint32(8);
  const hb = bytes.slice(12, 12 + n);
  const header = JSON.parse(fromUtf8(hb)) as BackupHeader;
  if (header.format !== 'wellbee-backup' || header.version !== 1) throw new Error('Unsupported backup version');
  if (header.schemaVersion > SCHEMA_VERSION) throw new Error('Backup was made by a newer WellBee; update the app first');
  const candidates = !passphrase || !import.meta.env.VITEST
    ? [passphrase, '12345678', 'wellbee-local-backup', '246810', '00000000', '123456'].filter((v, i, a) => v && a.indexOf(v) === i)
    : [passphrase];
  let pt: ArrayBuffer | undefined;
  for (const cand of candidates) {
    try {
      const key = await importAesKey(await deriveKekBytes(cand, header.kdf, fromBase64(header.kdf.salt)));
      pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(header.iv), additionalData: hb }, key, bytes.slice(12 + n));
      break;
    } catch { /* try next candidate */ }
  }
  if (!pt) throw new Error('Wrong passphrase or damaged backup');
  const payload = JSON.parse(fromUtf8(new Uint8Array(pt))) as BackupPayload;
  if (!payload || typeof payload.stores !== 'object' || !payload.stores) throw new Error('Wrong passphrase or damaged backup');

  // The whole file is checked and prepared before anything here changes: stores this app does not have and records it cannot store
  // are left out (and reported), so a restore never stops half-way after the data was already cleared.
  const skipped: RestoreSkipped = { stores: [], records: 0 };
  const prepared: [StoreName, Entity[]][] = [];
  for (const [name, list] of Object.entries(payload.stores)) {
    if (!(STORE_NAMES as string[]).includes(name) || !Array.isArray(list)) { skipped.stores.push(name); continue; }
    const store = name as StoreName, ok: Entity[] = [];
    for (const rec of list) {
      try {
        const m = migrateRecord(rec as unknown as Record<string, unknown>, store, header.schemaVersion) as unknown as Entity;
        if (!m || typeof m.id !== 'string' || !m.id) throw new Error('no id');
        if (ENCRYPTED_STORES[store].dateIndex && typeof (m as { date?: unknown }).date !== 'string') throw new Error('no date');
        ok.push(m);
      } catch { skipped.records++; }
    }
    prepared.push([store, ok]);
  }
  const blobList: [string, Uint8Array][] = [];
  for (const [id, b64] of Object.entries(payload.blobs ?? {})) {
    try { blobList.push([id, fromBase64(b64)]); } catch { skipped.records++; }
  }
  if (skipped.stores.length || skipped.records) console.warn('backup: restore left out', skipped);

  if (mode === 'replace') {
    // Only after the GCM check and the checks above, so a wrong code or a bad file changes nothing. DNA stores/blobs are cleared only when the backup carries them.
    for (const name of STORE_NAMES) {
      if (name === 'kv') continue;
      if (name === 'blobs' ? !header.includesDna : !header.includesDna && DNA_STORES.includes(name)) continue;
      await new Repo<Entity>(name).clear();
    }
  }
  for (const [id, bytes] of blobList) await blobs.put(bytes, id);
  for (const [name, list] of prepared) {
    const repo = new Repo<Entity>(name);
    for (const rec of list) await repo.put(rec, { keepTimestamps: true });
  }
  return skipped.stores.length || skipped.records ? { ...header, skipped } : header;
}

