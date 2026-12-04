import { DecryptError } from '../crypto/aead.ts';
import { PACKAGE_MAGIC, parsePackage, wrapPackageKeyWithDek } from '../crypto/package.ts';
import type { PackageHeader } from '../crypto/package.ts';
import { wipe } from '../crypto/bytes.ts';
import { blobs } from '../db/blobs.ts';
import { meta } from '../db/meta.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { ENGINE_VERSION } from './profile.ts';
import { openDnaPackage } from './pack.ts';
import type { DnaClient } from './client.ts';
import type { DnaProfile, ProfileCtx } from './types.ts';

/**
 * Provisioning of the built-in DNA package into the encrypted database (docs/dna-engine.md section 12).
 *   bundled package --(provisioning PIN)--> package key + packed genotypes
 *   packed genotypes -> blobs (encrypted under the DEK), dnaGenotypes record, keys.dnaPackageKey (PK wrapped by the DEK)
 * All functions need an unlocked session (the DEK). Nothing here logs or returns genotypes.
 */

export const PACKAGE_URL = './dna.pkg.enc';

/** Fetch the bundled package. null = none shipped (404, or an SPA fallback that is not a package). Same-origin only. */
export async function fetchBundledPackage(fetchImpl: typeof fetch = fetch, url: string = PACKAGE_URL): Promise<Uint8Array | null> {
  let res: Response;
  try { res = await fetchImpl(url, { cache: 'no-store' }); } catch { return null; }
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  const magic = new TextDecoder().decode(bytes.subarray(0, 8));
  return magic === PACKAGE_MAGIC ? bytes : null;
}

/**
 * Header of the bundled package without downloading it all (a Range request for the first 8 KB; servers that ignore
 * Range just send the whole file). Lets every unlock check "is a new package bundled?" for a few hundred bytes.
 */
export async function peekBundledHeader(fetchImpl: typeof fetch = fetch, url: string = PACKAGE_URL): Promise<PackageHeader | null> {
  let res: Response;
  try { res = await fetchImpl(url, { cache: 'no-store', headers: { Range: 'bytes=0-8191' } }); } catch { return null; }
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 8)) !== PACKAGE_MAGIC) return null;
  try { return parsePackage(bytes).header; } catch { return null; }
}

export function packageHeader(bytes: Uint8Array): PackageHeader { return parsePackage(bytes).header; }

/** Does this package still need installing? (nothing stored yet, or a different build of the bundled package) */
export async function needsInstall(header: PackageHeader): Promise<boolean> {
  const cur = await repos.dnaGenotypes.getMain();
  if (!cur) return true;
  if (cur.source === 'import') return false; // a manually imported file is never replaced silently
  return cur.packageBuiltAt !== header.payload.builtAt;
}

/** 'wrong-pin' = the provisioning PIN did not open the package (nothing stored). Other failures throw. */
export async function installPackage(bytes: Uint8Array, provisioningPin: string): Promise<'ok' | 'wrong-pin'> {
  let opened;
  try { opened = await openDnaPackage(bytes, provisioningPin); } catch (e) {
    if (e instanceof DecryptError) return 'wrong-pin';
    throw e;
  }
  try {
    const dek = session.key();
    const previous = await repos.dnaGenotypes.getMain();
    const blobId = await blobs.put(opened.packed);
    await meta.setDnaPackageKey(await wrapPackageKeyWithDek(dek, opened.packageKey));
    await repos.dnaGenotypes.setMain({
      packing: 'wb-genotypes-v1', snpCount: opened.header.payload.snpCount, source: 'builtin-package',
      packageBuiltAt: opened.header.payload.builtAt, blobId,
    });
    await repos.dnaProfile.remove('main'); // derived: recomputed on next use
    if (previous && previous.blobId !== blobId) await blobs.remove(previous.blobId);
    return 'ok';
  } finally {
    wipe(opened.packageKey);
  }
}

/** The profile for the stored genotypes: from the encrypted cache when it is current, else computed in the worker and cached. */
export async function loadProfile(client: DnaClient, ctx: ProfileCtx): Promise<DnaProfile | null> {
  const g = await repos.dnaGenotypes.getMain();
  if (!g) return null;
  const info = await client.info();
  const cached = await repos.dnaProfile.getMain();
  if (cached && cached.engineVersion === info.engine && cached.markerDbVersion === info.markerDb) {
    const p = cached.profile as DnaProfile;
    if (p.ctx?.pregnancyMode === ctx.pregnancyMode && p.ctx?.sex === ctx.sex) return p;
  }
  const blob = await blobs.get(g.blobId);
  if (!blob) throw new Error('DNA genotype blob is missing');
  const profile = await client.profile(blob, ctx);
  await repos.dnaProfile.setMain({ engineVersion: ENGINE_VERSION, markerDbVersion: info.markerDb, computedAt: profile.version.computedAt, profile });
  return profile;
}
