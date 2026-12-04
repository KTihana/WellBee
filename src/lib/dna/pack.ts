import { decryptPayload, buildPackage, parsePackage, unwrapPackageKey } from '../crypto/package.ts';
import type { BuiltPackage, PackageHeader } from '../crypto/package.ts';
import { importAesKey, DecryptError } from '../crypto/aead.ts';
import { wipe } from '../crypto/bytes.ts';
import type { KdfParams } from '../crypto/kdf.ts';
import { parseRawDna } from './formats.ts';
import { PackedGenotypes } from './packed.ts';
import type { ParseSummary } from './types.ts';

/**
 * Raw DNA file <-> encrypted package. Used by scripts/dna/build-package.mjs (Node) and by first-unlock provisioning (browser).
 * No DOM or Node-only APIs: WebCrypto (`crypto.subtle`) exists in both.
 */

export const PAYLOAD_ENCODING = 'wb-genotypes-v1';

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Parse a raw file, pack it, encrypt with the provisioning PIN. Returns counts in `summary`, never genotypes. */
export async function makeDnaPackage(
  raw: Uint8Array, provisioningPin: string, kdf?: Omit<KdfParams, 'salt'>, builtAt: string = new Date().toISOString(),
): Promise<BuiltPackage & { summary: ParseSummary }> {
  const { packed, summary } = parseRawDna(raw);
  const built = await buildPackage(packed, {
    encoding: PAYLOAD_ENCODING, snpCount: summary.snps, builtAt, sourceChip: summary.chip ?? summary.format,
    plaintextSha256: await sha256Hex(packed),
  }, provisioningPin, kdf);
  return { ...built, summary };
}

export class PackageIntegrityError extends Error {
  constructor(message: string) { super(message); this.name = 'PackageIntegrityError'; }
}

export interface OpenedPackage {
  header: PackageHeader;
  packed: Uint8Array<ArrayBuffer>;
  /** raw package key: the caller re-wraps it under the DEK and must wipe it */
  packageKey: Uint8Array<ArrayBuffer>;
}

/** Unwrap with the provisioning PIN and decrypt. Throws DecryptError on a wrong PIN or tampering. */
export async function openDnaPackage(bytes: Uint8Array, provisioningPin: string): Promise<OpenedPackage> {
  const pkg = parsePackage(bytes);
  const packageKey = await unwrapPackageKey(pkg, provisioningPin);
  try {
    const packed = await decryptPayload(pkg, await importAesKey(packageKey, false, ['decrypt']));
    if (pkg.header.payload.encoding !== PAYLOAD_ENCODING) throw new PackageIntegrityError('Unsupported payload encoding');
    const want = pkg.header.payload.plaintextSha256;
    if (want && want !== (await sha256Hex(packed))) throw new PackageIntegrityError('Payload checksum mismatch');
    const g = PackedGenotypes.fromBytes(packed); // validates the blob structure
    if (g.count !== pkg.header.payload.snpCount) throw new PackageIntegrityError('SNP count mismatch');
    return { header: pkg.header, packed, packageKey };
  } catch (e) {
    wipe(packageKey);
    if (e instanceof Error && e.name === 'OperationError') throw new DecryptError();
    throw e;
  }
}
