import { randomBytes } from '../crypto/bytes.ts';

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'; // Crockford base32

/**
 * Opaque random id: 16 chars x 5 bits = 80 bits. Deliberately NOT time-ordered: ids are plaintext
 * IndexedDB keys, so they must not leak creation time. Order by `createdAt` after decrypting.
 */
export function newId(): string {
  let s = '';
  for (const b of randomBytes(16)) s += ALPHABET[b % 32];
  return s;
}
