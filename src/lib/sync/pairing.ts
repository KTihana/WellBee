import { concat, fromBase64, fromUtf8, randomBytes, toBase64, utf8 } from '../crypto/bytes.ts';

/**
 * Pairing crypto (WebCrypto only). The pairing code is the ONLY secret and it travels only in the QR / link / typed code,
 * never through the server. From it both devices derive (1) an opaque lookup id and (2) an AES key. The server holds a blob
 * sealed under (2) for at most 10 minutes; it cannot open it. See docs/sync.md.
 */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols, no I O 0 1
export const CODE_LENGTH = 10;                                     // 50 bits, typed on a laptop
export const SECRET_BYTES = 16;                                    // 128 bits, travels only in the QR / link
export const PAIR_ITERATIONS = 300_000;                            // PBKDF2-SHA256: slows offline guessing of the code

export function newPairCode(): string {
  let s = '';
  for (const b of randomBytes(CODE_LENGTH)) s += CODE_ALPHABET[b % 32];
  return s;
}
export const formatCode = (c: string): string => `${c.slice(0, 5)}-${c.slice(5)}`;

/** 128-bit secret for the QR link (base64url, 22 chars). Strong enough that no key stretching is needed. */
export function newPairSecret(): string { return b64url(randomBytes(SECRET_BYTES)); }
export const normalizeSecret = (s: string): string | null => (/^[A-Za-z0-9_-]{22}$/.test(s.trim()) ? s.trim() : null);
/** Typed input to canonical form: upper case, no spaces or dashes. Returns null unless it is a valid code. */
export function normalizeCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s-]/g, '');
  return c.length === CODE_LENGTH && [...c].every((ch) => CODE_ALPHABET.includes(ch)) ? c : null;
}

function b64url(b: Uint8Array): string { return toBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const sha256 = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));

export interface PairKeys { pid: string; key: CryptoKey; }

/** `iterations`: PBKDF2 rounds. The short typed code is stretched (PAIR_ITERATIONS); the 128-bit link secret needs none (1). */
export async function derivePairKeys(code: string, iterations = PAIR_ITERATIONS): Promise<PairKeys> {
  const base = await crypto.subtle.importKey('raw', utf8(code) as BufferSource, 'PBKDF2', false, ['deriveBits']);
  const master = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8('wellbee:pair:v1') as BufferSource, iterations }, base, 256));
  const pid = b64url(await sha256(concat(utf8('pid'), master)));
  const key = await crypto.subtle.importKey('raw', (await sha256(concat(utf8('key'), master))) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { pid, key };
}

export interface SealedB64 { iv: string; ct: string; }

/** What the new device needs: the sync key (raw 32 bytes). */
export async function sealPairBlob(keys: PairKeys, syncKeyRaw: Uint8Array): Promise<SealedB64> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(`wellbee:pair-blob:v1:${keys.pid}`) as BufferSource }, keys.key, utf8(JSON.stringify({ sk: toBase64(syncKeyRaw) })) as BufferSource));
  return { iv: toBase64(iv), ct: toBase64(ct) };
}

/** Throws when the code is wrong or the blob was altered. */
export async function openPairBlob(keys: PairKeys, blob: SealedB64): Promise<Uint8Array<ArrayBuffer>> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(blob.iv) as BufferSource, additionalData: utf8(`wellbee:pair-blob:v1:${keys.pid}`) as BufferSource }, keys.key, fromBase64(blob.ct) as BufferSource);
  return fromBase64((JSON.parse(fromUtf8(new Uint8Array(pt))) as { sk: string }).sk);
}
