import type { LockRecord } from '../crypto/lock.ts';
import { getDb } from './database.ts';

import type { KdfParams } from '../crypto/kdf.ts';

/** Backup key wrapped under the DEK (AES-GCM, AAD 'wellbee:backup-key:v1'); `kdf` is what the backup code was stretched with. */
export interface WrappedBackupKey { kdf: KdfParams; iv: string; ct: string; setAt: string; }

/** Plain `meta` / `keys` stores. Only public parameters and ciphertext live here. */
export interface AttemptState { failures: number; lockedUntil: number; }

/** The lock record changed (e.g. in another tab) between reading it and writing the new one. */
export class StaleLockError extends Error { constructor() { super('Lock record changed'); this.name = 'StaleLockError'; } }

export const meta = {
  async getLock(): Promise<LockRecord | undefined> { return (await getDb()).get('meta', 'lock'); },
  async setLock(rec: LockRecord): Promise<void> { await (await getDb()).put('meta', rec, 'lock'); },
  /** Device key for "Ask for PIN" off: a non-extractable CryptoKey (structured clone), plain `keys` store. */
  async getDeviceKey(): Promise<CryptoKey | undefined> { return (await getDb()).get('keys', 'deviceKey'); },
  /**
   * Atomic: the lock record and the device key change together (one transaction), so the DEK is never left without a working wrap.
   * A synchronous throw while queuing a request (e.g. DataCloneError) aborts the whole transaction, so nothing already queued commits.
   * `expected`: compare-and-set. If the stored lock record no longer matches it (another tab changed it), nothing is written
   * and StaleLockError is thrown.
   */
  async setLockAndDeviceKey(rec: LockRecord, key: CryptoKey | null, expected?: LockRecord): Promise<void> {
    const tx = (await getDb()).transaction(['meta', 'keys'], 'readwrite');
    const done = tx.done;
    done.catch(() => {}); // an abort is reported through the throw below, not as an unhandled rejection
    try {
      if (expected) {
        const cur = (await tx.objectStore('meta').get('lock')) as LockRecord | undefined;
        if (!cur || JSON.stringify(cur.slots) !== JSON.stringify(expected.slots)) throw new StaleLockError();
      }
      const quiet = (p: Promise<unknown>) => { p.catch(() => {}); }; // queued requests reject when the transaction aborts
      quiet(tx.objectStore('meta').put(rec, 'lock'));
      quiet(key ? tx.objectStore('keys').put(key, 'deviceKey') : tx.objectStore('keys').delete('deviceKey'));
    } catch (e) {
      try { tx.abort(); } catch { /* already finished */ }
      throw e;
    }
    await done;
  },
  async getAttempts(): Promise<AttemptState> {
    return ((await (await getDb()).get('meta', 'attempts')) as AttemptState | undefined) ?? { failures: 0, lockedUntil: 0 };
  },
  async setAttempts(a: AttemptState): Promise<void> { await (await getDb()).put('meta', a, 'attempts'); },
  async getSchemaVersion(): Promise<number> { return ((await (await getDb()).get('meta', 'schemaVersion')) as number | undefined) ?? 0; },
  async getDnaPackageKey(): Promise<{ iv: string; ct: string } | undefined> { return (await getDb()).get('keys', 'dnaPackageKey'); },
  async setDnaPackageKey(w: { iv: string; ct: string }): Promise<void> { await (await getDb()).put('keys', w, 'dnaPackageKey'); },
  async clearDnaPackageKey(): Promise<void> { await (await getDb()).delete('keys', 'dnaPackageKey'); },
  /** Backup key (Argon2id of the backup code), wrapped under the DEK. Plain store: ciphertext + public KDF params only. */
  async getBackupKey(): Promise<WrappedBackupKey | undefined> { return (await getDb()).get('keys', 'backupKey'); },
  async setBackupKey(w: WrappedBackupKey): Promise<void> { await (await getDb()).put('keys', w, 'backupKey'); },
  /** FileSystemDirectoryHandle of the backup folder (structured-cloneable; carries no data). */
  async getBackupDir(): Promise<unknown> { return (await getDb()).get('keys', 'backupDirHandle'); },
  async setBackupDir(h: unknown): Promise<void> { await (await getDb()).put('keys', h, 'backupDirHandle'); },
  async clearBackupDir(): Promise<void> { await (await getDb()).delete('keys', 'backupDirHandle'); },
};
