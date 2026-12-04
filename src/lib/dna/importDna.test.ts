import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { buildDemoProfile, demoGenotypeRows } from '../../features/dna/demo.ts';
import type { DbMarker } from '../../features/dna/view.ts';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { blobs } from '../db/blobs.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { meta } from '../db/meta.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { createInlineClient } from './client.ts';
import { packageDeclined, setPackageDeclined } from './dnaPrefs.ts';
import { useDna } from './dnaStore.ts';
import { canStoreDna, DnaInsecureError, importDnaBytes, removeDnaData } from './importDna.ts';
import { makeDnaPackage } from './pack.ts';
import { PackedGenotypes } from './packed.ts';
import { loadProfile, needsInstall, peekBundledHeader } from './provision.ts';
import { toMyHeritage } from './testFixtures.ts';
import type { MarkerDb } from './types.ts';

const DB = markersJson as unknown as MarkerDb;
const MARKERS = (markersJson as unknown as { markers: DbMarker[] }).markers;
const SYN = () => toMyHeritage(demoGenotypeRows(MARKERS)); // SYNTHETIC fixture only, never a real file
const CTX = { pregnancyMode: 'off', sex: 'female', now: '2026-11-09T00:00:00.000Z' } as const;

const store = new Map<string, string>();
beforeEach(async () => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
  useDna.getState().reset();
});
afterEach(() => { vi.unstubAllGlobals(); session.lock(); });

describe('in-app DNA import (same parser and pipeline as the build script)', () => {
  it('stores the full packed genotypes encrypted with the DEK and the profile matches the demo profile', async () => {
    const client = createInlineClient(DB);
    const r = await importDnaBytes(client, SYN());
    const g = await repos.dnaGenotypes.getMain();
    expect(g).toMatchObject({ source: 'import', packing: 'wb-genotypes-v1', snpCount: r.snps, format: 'myheritage', chip: 'GSA' });
    const blob = await blobs.get(g!.blobId);
    expect(PackedGenotypes.fromBytes(blob!).count).toBe(r.snps);
    // rows in IndexedDB are ciphertext: the packed bytes are not stored in the clear
    const row = await (await getDb()).get('blobs', g!.blobId);
    expect(Buffer.from(row.ct).includes(Buffer.from(blob!))).toBe(false);
    const p = await loadProfile(client, CTX);
    expect(p!.diagnostics.markersCalled).toBe(buildDemoProfile(MARKERS).diagnostics.markersCalled);
    expect(JSON.stringify(r)).not.toMatch(/rs429358/); // counts only
  });

  it('refuses without encryption (locked session or insecure context) and stores nothing', async () => {
    const client = createInlineClient(DB);
    session.lock();
    expect(canStoreDna()).toBe(false);
    await expect(importDnaBytes(client, SYN())).rejects.toBeInstanceOf(DnaInsecureError);
    session.unlock(await importAesKey(randomBytes(32)));
    vi.stubGlobal('window', { isSecureContext: false });
    expect(canStoreDna()).toBe(false);
    await expect(importDnaBytes(client, SYN())).rejects.toBeInstanceOf(DnaInsecureError);
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
    expect(await (await getDb()).count('blobs')).toBe(0);
  });

  it('replace swaps the blob and removes the old one; remove deletes everything and stops the bundled package', async () => {
    const client = createInlineClient(DB);
    await importDnaBytes(client, SYN());
    const first = (await repos.dnaGenotypes.getMain())!.blobId;
    await loadProfile(client, CTX);
    await importDnaBytes(client, toMyHeritage(demoGenotypeRows(MARKERS).slice(0, 50)));
    const second = (await repos.dnaGenotypes.getMain())!;
    expect(second.blobId).not.toBe(first);
    expect(second.snpCount).toBe(50);
    expect(await blobs.get(first)).toBeUndefined();
    expect(await repos.dnaProfile.getMain()).toBeUndefined(); // derived cache cleared
    await meta.setDnaPackageKey({ iv: 'a', ct: 'b' });
    await removeDnaData();
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
    expect(await blobs.get(second.blobId)).toBeUndefined();
    expect(await meta.getDnaPackageKey()).toBeUndefined();
    expect(packageDeclined()).toBe(true);
  });

  it('an imported file is never replaced by the bundled package', async () => {
    await importDnaBytes(createInlineClient(DB), SYN());
    const built = await makeDnaPackage(SYN(), '482913', TEST_KDF, '2030-01-01T00:00:00.000Z');
    expect(await needsInstall(built.header)).toBe(false);
  });
});

describe('DNA store: import, guard, permanent "Not now"', () => {
  const file = () => new File([SYN() as BlobPart], 'raw.csv');

  it('importFile succeeds, reports counts, and clears the cache so the profile recomputes', async () => {
    await useDna.getState().importFile(file(), { pregnancyMode: 'off' });
    const s = useDna.getState();
    expect(s.import.phase).toBe('done');
    expect(s.profileStatus).toBe('ready');
    if (s.import.phase === 'done') expect(s.import.markers).toBe(s.profile!.diagnostics.markersCalled);
  });

  it('startImport refuses on an insecure context with the insecure reason, before any file is read', () => {
    vi.stubGlobal('window', { isSecureContext: false });
    expect(useDna.getState().startImport()).toBe(false);
    expect(useDna.getState().import).toEqual({ phase: 'error', reason: 'insecure' });
  });

  it('importFile refuses when not encrypted and stores nothing', async () => {
    session.lock();
    await useDna.getState().importFile(file(), { pregnancyMode: 'off' });
    expect(useDna.getState().import).toEqual({ phase: 'error', reason: 'insecure' });
    session.unlock(await importAesKey(randomBytes(32)));
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
  });

  it('an unreadable file gives a friendly error and stores nothing', async () => {
    await useDna.getState().importFile(new File(['hello world'], 'x.txt'), { pregnancyMode: 'off' });
    expect(useDna.getState().import).toEqual({ phase: 'error', reason: 'unreadable' });
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
  });

  it('"Not now" is permanent: provisioning is not even checked afterwards, and Remove keeps it that way', async () => {
    const fetchSpy = vi.fn(async () => new Response('nope', { status: 404 }));
    vi.stubGlobal('fetch', fetchSpy);
    useDna.getState().skipProvisioning();
    expect(packageDeclined()).toBe(true);
    useDna.getState().reset();
    await useDna.getState().startProvisioning('123456');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(useDna.getState().provision).toBe('skipped');
    // no package served at all: nothing is asked
    setPackageDeclined(false);
    await useDna.getState().startProvisioning();
    expect(useDna.getState().provision).toBe('none');
    expect(await peekBundledHeader(fetchSpy as unknown as typeof fetch)).toBeNull();
    await useDna.getState().importFile(file(), { pregnancyMode: 'off' });
    await useDna.getState().removeDna();
    expect(useDna.getState().profileStatus).toBe('none');
    expect(packageDeclined()).toBe(true);
  });
});
