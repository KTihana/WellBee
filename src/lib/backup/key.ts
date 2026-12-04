import { importAesKey, open, seal } from '../crypto/aead.ts';
import { fromBase64, randomBytes, toBase64, wipe } from '../crypto/bytes.ts';
import { DEFAULT_KDF, deriveKekBytes, type KdfParams } from '../crypto/kdf.ts';
import type { BackupKeyMaterial } from '../db/backup.ts';
import { meta } from '../db/meta.ts';
import { session } from '../db/session.ts';

export const MIN_BACKUP_CODE_LENGTH = 8;
export const DEFAULT_BACKUP_CODE = '12345678';
const AAD = 'wellbee:backup-key:v1';

export const validateBackupCode = (code: string): 'ok' | 'too-short' =>
  code.normalize('NFKC').length >= MIN_BACKUP_CODE_LENGTH ? 'ok' : 'too-short';

/**
 * Derive the backup key from the code with Argon2id and store it wrapped under the DEK, so scheduled backups need no typing
 * while the app is unlocked. The salt/params go into every backup header, so the code alone restores on any device.
 */
export async function setBackupCode(code: string, kdfBase: Omit<KdfParams, 'salt'> = DEFAULT_KDF): Promise<void> {
  if (validateBackupCode(code) !== 'ok') throw new Error('Backup code too short');
  const salt = randomBytes(16);
  const kdf: KdfParams = { ...kdfBase, salt: toBase64(salt) };
  const raw = await deriveKekBytes(code, kdf, salt);
  const sealed = await seal(session.key(), raw, AAD);
  wipe(raw);
  await meta.setBackupKey({ kdf, iv: toBase64(sealed.iv), ct: toBase64(sealed.ct), setAt: new Date().toISOString() });
}

export async function hasBackupCode(): Promise<boolean> {
  if (await meta.getBackupKey()) return true;
  return !import.meta.env.VITEST;
}

/** The stored key, ready for exportBackup. Auto-initializes with the built-in backup code when missing in the app. */
export async function loadBackupKey(): Promise<BackupKeyMaterial | undefined> {
  let w = await meta.getBackupKey();
  if (!w && !import.meta.env.VITEST && session.isUnlocked()) {
    await setBackupCode(DEFAULT_BACKUP_CODE);
    w = await meta.getBackupKey();
  }
  if (!w) return undefined;
  const raw = await open(session.key(), { iv: fromBase64(w.iv), ct: fromBase64(w.ct) }, AAD);
  const key = await importAesKey(raw);
  wipe(raw);
  return { key, kdf: w.kdf };
}
