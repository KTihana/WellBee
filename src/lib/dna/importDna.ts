import { blobs } from '../db/blobs.ts';
import { meta } from '../db/meta.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { setPackageDeclined } from './dnaPrefs.ts';
import { PackedGenotypes } from './packed.ts';
import type { DnaClient } from './client.ts';
import type { ParseSummary } from './types.ts';

/**
 * In-app DNA import: the raw file is parsed on the device (Web Worker), packed, and stored as a blob encrypted with the
 * app's data key (DEK, unlocked by her app PIN). No separate DNA password.
 * Security guard: DNA is stored ONLY when real encryption is active (secure context AND unlocked DEK). On plain-http dev,
 * rows can be stored unencrypted, so the import is refused there. Nothing here logs or returns genotypes (counts only).
 */

export class DnaInsecureError extends Error {
  constructor() { super('DNA can only be stored when encryption is active'); this.name = 'DnaInsecureError'; }
}

const secureContext = (): boolean =>
  typeof crypto !== 'undefined' && !!crypto.subtle && (typeof window === 'undefined' || window.isSecureContext !== false);

/** True only with WebCrypto in a secure context and an unlocked session key. */
export const canStoreDna = (): boolean => secureContext() && session.isUnlocked();

export const MAX_DNA_FILE_BYTES = 150 * 1024 * 1024;

/** Largest stage hint for the progress line: reading -> parsing -> saving. */
export type ImportStage = 'reading' | 'parsing' | 'saving';

export interface ImportResult { summary: ParseSummary; snps: number }

/**
 * Parse (in the worker) and store `bytes`. `source: 'import'` is never replaced by the bundled package.
 * Throws DnaInsecureError (before anything is read), DnaParseError (unreadable file) or LockedError.
 */
export async function importDnaBytes(client: DnaClient, bytes: Uint8Array, onStage?: (s: ImportStage) => void): Promise<ImportResult> {
  if (!canStoreDna()) throw new DnaInsecureError();
  onStage?.('parsing');
  const { packed, summary } = await client.parse(bytes);
  PackedGenotypes.fromBytes(packed); // validates the structure before anything is stored
  if (!canStoreDna()) throw new DnaInsecureError(); // locked or context changed while parsing
  onStage?.('saving');
  const previous = await repos.dnaGenotypes.getMain();
  const blobId = await blobs.put(packed);
  await repos.dnaGenotypes.setMain({
    packing: 'wb-genotypes-v1', snpCount: summary.snps, source: 'import', blobId,
    format: summary.format, chip: summary.chip, importedAt: new Date().toISOString()
  });
  await repos.dnaProfile.remove('main'); // derived: recomputed on next use
  if (previous && previous.blobId !== blobId) await blobs.remove(previous.blobId);
  return { summary, snps: summary.snps };
}

/** Delete the genotypes, the cached profile and the package key. Not undoable. The bundled package is not offered again. */
export async function removeDnaData(): Promise<void> {
  const g = await repos.dnaGenotypes.getMain();
  if (g) await blobs.remove(g.blobId);
  await repos.dnaGenotypes.remove('main');
  await repos.dnaProfile.remove('main');
  await meta.clearDnaPackageKey();
  setPackageDeclined(true);
}
