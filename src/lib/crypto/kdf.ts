import { argon2id } from 'hash-wasm';
import { utf8 } from './bytes.ts';

/**
 * Argon2id parameters. Stored next to every wrapped key, so they can be raised later
 * (re-wrap at next PIN entry) without breaking old records.
 * Default: 64 MiB, 6 passes, 1 lane = about 0.17 s on an Apple-silicon laptop in WASM;
 * budgeted at roughly 0.5-1 s on a mid-range Android phone (3-5x slower WASM).
 */
export interface KdfParams {
  alg: 'argon2id';
  /** memory in KiB */
  m: number;
  /** iterations (passes) */
  t: number;
  /** parallelism (lanes); hash-wasm runs single-threaded, keep 1 */
  p: number;
  /** base64 salt (16 bytes) */
  salt: string;
}

export const DEFAULT_KDF = { alg: 'argon2id', m: 65536, t: 6, p: 1 } as const;

/** Fast parameters for unit tests only. Never used in the app. */
export const TEST_KDF = { alg: 'argon2id', m: 256, t: 1, p: 1 } as const;

/** Derive a 256-bit key-encryption key from a PIN/passphrase. */
export async function deriveKekBytes(secret: string, params: KdfParams, saltBytes: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const out = await argon2id({
    password: utf8(secret.normalize('NFKC')),
    salt: saltBytes,
    parallelism: params.p,
    iterations: params.t,
    memorySize: params.m,
    hashLength: 32,
    outputType: 'binary',
  });
  return out as Uint8Array<ArrayBuffer>;
}
