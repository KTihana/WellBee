import { open, seal, importAesKey, type Sealed } from './aead.ts';
import { concat, fromBase64, fromUtf8, randomBytes, toBase64, utf8, wipe } from './bytes.ts';
import { DEFAULT_KDF, deriveKekBytes, type KdfParams } from './kdf.ts';

/**
 * DNA package (`private/dna.enc`). Built offline by `npm run dna:build` (step 2), bundled into the web build/APK.
 *
 *   bytes 0..7    magic "WBDNAPK1"
 *   bytes 8..11   header length N (uint32 big-endian)
 *   bytes 12..    header JSON (UTF-8, N bytes)
 *   rest          ciphertext of the payload (AES-256-GCM, AAD = header bytes), 16-byte tag at the end
 *
 * Key chain: a random 256-bit package key (PK) encrypts the payload. The PK is wrapped by an Argon2id key
 * derived from the *provisioning PIN* (the PIN she types into dna:build). On first unlock the app unwraps
 * the PK with the PIN she just entered (or asks for the provisioning PIN once), then stores the PK
 * re-wrapped under her DEK (`keys` store, 'dnaPackageKey'). From then on the package opens with the DEK
 * alone, so changing the PIN never needs a rebuild.
 */

export const PACKAGE_MAGIC = 'WBDNAPK1';
const PK_AAD = 'wellbee:dna-pk:v1';

export interface PackageHeader {
  format: 'wellbee-dna-package';
  version: 1;
  cipher: 'AES-256-GCM';
  /** KDF for the provisioning PIN that wraps the package key */
  kdf: KdfParams;
  wrappedPackageKey: { iv: string; ct: string };
  /** payload IV (base64, 12 bytes) */
  iv: string;
  payload: {
    encoding: 'wb-genotypes-v1' | string;
    snpCount: number;
    builtAt: string;
    sourceChip?: string;
    /** sha-256 hex of the plaintext payload, for diagnostics only (inside AAD-authenticated header) */
    plaintextSha256?: string;
  };
}

export interface BuiltPackage { bytes: Uint8Array<ArrayBuffer>; header: PackageHeader; }

export async function buildPackage(
  payload: Uint8Array, meta: PackageHeader['payload'], provisioningPin: string,
  kdfBase: Omit<KdfParams, 'salt'> = DEFAULT_KDF,
): Promise<BuiltPackage> {
  const pkBytes = randomBytes(32);
  const salt = randomBytes(16);
  const kdf: KdfParams = { ...kdfBase, salt: toBase64(salt) };
  const kek = await importAesKey(await deriveKekBytes(provisioningPin, kdf, salt));
  const wrapped = await seal(kek, pkBytes, PK_AAD);
  const pk = await importAesKey(pkBytes);
  wipe(pkBytes);

  const iv = randomBytes(12);
  const header: PackageHeader = {
    format: 'wellbee-dna-package', version: 1, cipher: 'AES-256-GCM', kdf,
    wrappedPackageKey: { iv: toBase64(wrapped.iv), ct: toBase64(wrapped.ct) },
    iv: toBase64(iv), payload: meta,
  };
  const headerBytes = utf8(JSON.stringify(header));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: headerBytes }, pk, payload as BufferSource));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, headerBytes.length);
  return { bytes: concat(utf8(PACKAGE_MAGIC), len, headerBytes, ct), header };
}

export interface ParsedPackage { header: PackageHeader; headerBytes: Uint8Array<ArrayBuffer>; ciphertext: Uint8Array<ArrayBuffer>; }

export function parsePackage(bytes: Uint8Array): ParsedPackage {
  if (bytes.length < 12 || fromUtf8(bytes.subarray(0, 8)) !== PACKAGE_MAGIC) throw new Error('Not a WellBee DNA package');
  const n = new DataView(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength).getUint32(8);
  const headerBytes = bytes.slice(12, 12 + n);
  const header = JSON.parse(fromUtf8(headerBytes)) as PackageHeader;
  if (header.format !== 'wellbee-dna-package' || header.version !== 1) throw new Error('Unsupported DNA package version');
  return { header, headerBytes, ciphertext: bytes.slice(12 + n) };
}

/** Unwrap the package key with the provisioning PIN. Returns raw bytes so the caller can re-wrap under the DEK. */
export async function unwrapPackageKey(pkg: ParsedPackage, provisioningPin: string): Promise<Uint8Array<ArrayBuffer>> {
  const salt = fromBase64(pkg.header.kdf.salt);
  const kek = await importAesKey(await deriveKekBytes(provisioningPin, pkg.header.kdf, salt));
  const w = pkg.header.wrappedPackageKey;
  return open(kek, { iv: fromBase64(w.iv), ct: fromBase64(w.ct) } as Sealed, PK_AAD);
}

export async function decryptPayload(pkg: ParsedPackage, packageKey: CryptoKey): Promise<Uint8Array<ArrayBuffer>> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(pkg.header.iv), additionalData: pkg.headerBytes }, packageKey, pkg.ciphertext);
  return new Uint8Array(pt);
}

/** Wrap the package key under the DEK for storage in IndexedDB (`keys` store). */
export async function wrapPackageKeyWithDek(dek: CryptoKey, pkBytes: Uint8Array): Promise<{ iv: string; ct: string }> {
  const s = await seal(dek, pkBytes, 'wellbee:dna-pk-dek:v1');
  return { iv: toBase64(s.iv), ct: toBase64(s.ct) };
}

export async function unwrapPackageKeyWithDek(dek: CryptoKey, w: { iv: string; ct: string }): Promise<CryptoKey> {
  const raw = await open(dek, { iv: fromBase64(w.iv), ct: fromBase64(w.ct) }, 'wellbee:dna-pk-dek:v1');
  const key = await importAesKey(raw, false, ['decrypt']);
  wipe(raw);
  return key;
}
