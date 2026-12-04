/**
 * The data key lives ONLY here, in module memory, as a non-extractable CryptoKey.
 * `lock()` drops the reference; nothing is ever written to storage.
 */
let dek: CryptoKey | null = null;

export class LockedError extends Error {
  constructor() { super('Database is locked'); this.name = 'LockedError'; }
}

export const session = {
  unlock(key: CryptoKey): void { dek = key; },
  lock(): void { dek = null; },
  isUnlocked(): boolean { return dek !== null; },
  key(): CryptoKey { if (!dek) throw new LockedError(); return dek; },
};
