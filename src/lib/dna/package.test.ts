/// <reference types="node" />
import 'fake-indexeddb/auto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { DecryptError, importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { parsePackage, unwrapPackageKeyWithDek } from '../crypto/package.ts';
import { blobs } from '../db/blobs.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { meta } from '../db/meta.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { createHandler } from './engine.ts';
import { createInlineClient } from './client.ts';
import { parseRawDna } from './formats.ts';
import { makeDnaPackage, openDnaPackage } from './pack.ts';
import { PackedGenotypes } from './packed.ts';
import { fetchBundledPackage, installPackage, loadProfile, needsInstall, peekBundledHeader } from './provision.ts';
import { randomMyHeritage, toMyHeritage } from './testFixtures.ts';
import type { MarkerDb } from './types.ts';

const DB = markersJson as unknown as MarkerDb;
const ROOT = path.resolve(import.meta.dirname, '../../..');
const rows = [
  { rsid: 'rs429358', chr: '19', pos: 1, gt: 'CT' }, { rsid: 'rs7412', chr: '19', pos: 2, gt: 'CC' },
  { rsid: 'rs1801133', chr: '1', pos: 3, gt: 'AG' }, { rsid: 'rs4680', chr: '22', pos: 4, gt: '--' },
];
const raw = () => toMyHeritage(rows);
const PIN = '482913';

describe('package round trip (test PIN, fast KDF)', () => {
  it('builds, opens with the PIN, and returns the same packed genotypes; header carries counts only', async () => {
    const built = await makeDnaPackage(raw(), PIN, TEST_KDF, '2026-11-08T10:00:00.000Z');
    expect(built.header.payload).toMatchObject({ encoding: 'wb-genotypes-v1', snpCount: 4, builtAt: '2026-11-08T10:00:00.000Z', sourceChip: 'GSA' });
    expect(built.summary).toMatchObject({ snps: 4, noCalls: 1 });
    const opened = await openDnaPackage(built.bytes, PIN);
    expect(opened.packed).toEqual(parseRawDna(raw()).packed);
    expect(opened.packageKey).toHaveLength(32);
    const g = PackedGenotypes.fromBytes(opened.packed);
    expect(g.count).toBe(4);
  });
  it('the package contains no plaintext rsIDs or genotypes and is not the packed blob', async () => {
    const built = await makeDnaPackage(raw(), PIN, TEST_KDF);
    const text = Buffer.from(built.bytes).toString('latin1');
    expect(text).not.toContain('rs429358');
    expect(text).not.toContain('MyHeritage');
    expect(text.startsWith('WBDNAPK1')).toBe(true);
    const packed = parseRawDna(raw()).packed;
    expect(Buffer.from(built.bytes).includes(Buffer.from(packed))).toBe(false);
  });
  it('wrong PIN and tampering fail with DecryptError', async () => {
    const built = await makeDnaPackage(raw(), PIN, TEST_KDF);
    await expect(openDnaPackage(built.bytes, '000000')).rejects.toBeInstanceOf(DecryptError);
    const flipped = built.bytes.slice();
    flipped[flipped.length - 20] ^= 1; // ciphertext
    await expect(openDnaPackage(flipped, PIN)).rejects.toBeInstanceOf(DecryptError);
    const hdr = built.bytes.slice();
    hdr[12 + 30] ^= 1; // header bytes are AAD (or break the JSON)
    await expect(openDnaPackage(hdr, PIN)).rejects.toThrow();
    await expect(openDnaPackage(new Uint8Array(40), PIN)).rejects.toThrow(/Not a WellBee DNA package/);
  });
  it('different builds of the same file are not byte-identical (fresh key, salt, IV)', async () => {
    const a = await makeDnaPackage(raw(), PIN, TEST_KDF);
    const b = await makeDnaPackage(raw(), PIN, TEST_KDF);
    expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(false);
  });
});

describe('first-unlock provisioning (fake IndexedDB)', () => {
  beforeEach(async () => {
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
  });

  it('installs the package under the DEK, stores genotypes + wrapped package key, and computes the profile', async () => {
    const built = await makeDnaPackage(raw(), PIN, TEST_KDF, '2026-11-08T10:00:00.000Z');
    expect(await needsInstall(built.header)).toBe(true);
    expect(await installPackage(built.bytes, PIN)).toBe('ok');
    const g = await repos.dnaGenotypes.getMain();
    expect(g).toMatchObject({ source: 'builtin-package', snpCount: 4, packageBuiltAt: '2026-11-08T10:00:00.000Z' });
    expect(await needsInstall(built.header)).toBe(false);
    // the blob decrypts under the DEK and holds the genotypes
    const blob = await blobs.get(g!.blobId);
    expect(PackedGenotypes.fromBytes(blob!).get('rs1801133')).toBeDefined();
    // the package key is stored wrapped by the DEK: the package opens with the DEK alone, no PIN
    const wrapped = await meta.getDnaPackageKey();
    const pk = await unwrapPackageKeyWithDek(session.key(), wrapped!);
    const pkg = parsePackage(built.bytes);
    expect(pk.type).toBe('secret');
    expect(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Uint8Array.from(atob(pkg.header.iv), (c) => c.charCodeAt(0)), additionalData: pkg.headerBytes }, pk, pkg.ciphertext)).length).toBeGreaterThan(16);
    // nothing readable is stored in the raw database rows
    const row = await (await getDb()).get('blobs', g!.blobId);
    expect(Buffer.from(row.ct).includes(Buffer.from(parseRawDna(raw()).packed))).toBe(false);

    const client = createInlineClient(DB);
    const profile = await loadProfile(client, { pregnancyMode: 'off', sex: 'female', now: '2026-11-08T00:00:00.000Z' });
    expect(profile?.markers.find((m) => m.id === 'APOE_haplotype')?.genotype).toBe('e3/e4'); // rs429358 + rs7412 present
  });

  it('wrong provisioning PIN stores nothing; a changed package is detected; an imported file is never replaced', async () => {
    const a = await makeDnaPackage(raw(), PIN, TEST_KDF, '2026-11-08T10:00:00.000Z');
    expect(await installPackage(a.bytes, '111111')).toBe('wrong-pin');
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
    expect(await meta.getDnaPackageKey()).toBeUndefined();
    await installPackage(a.bytes, PIN);
    const b = await makeDnaPackage(raw(), PIN, TEST_KDF, '2026-11-09T10:00:00.000Z');
    expect(await needsInstall(b.header)).toBe(true);
    const oldBlob = (await repos.dnaGenotypes.getMain())!.blobId;
    expect(await installPackage(b.bytes, PIN)).toBe('ok');
    expect(await blobs.get(oldBlob)).toBeUndefined(); // old blob removed
    await repos.dnaGenotypes.setMain({ packing: 'wb-genotypes-v1', snpCount: 1, source: 'import', blobId: 'x' });
    expect(await needsInstall(b.header)).toBe(false);
  });

  it('profile cache is reused, and recomputed when pregnancy mode changes', async () => {
    const built = await makeDnaPackage(raw(), PIN, TEST_KDF);
    await installPackage(built.bytes, PIN);
    let calls = 0;
    const inner = createInlineClient(DB);
    const client = { ...inner, profile: async (...a: Parameters<typeof inner.profile>) => { calls++; return inner.profile(...a); } };
    await loadProfile(client, { pregnancyMode: 'off', sex: 'female' });
    await loadProfile(client, { pregnancyMode: 'off', sex: 'female' });
    expect(calls).toBe(1);
    const p = await loadProfile(client, { pregnancyMode: 'pregnant', sex: 'female' });
    expect(calls).toBe(2);
    expect(p?.ctx.pregnancyMode).toBe('pregnant');
  });

  it('fetching: serves only real packages (an SPA fallback or 404 means "none")', async () => {
    const built = await makeDnaPackage(raw(), PIN, TEST_KDF);
    const ok = (async () => new Response(built.bytes)) as unknown as typeof fetch;
    const html = (async () => new Response('<!doctype html>')) as unknown as typeof fetch;
    const nf = (async () => new Response('nope', { status: 404 })) as unknown as typeof fetch;
    const boom = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect((await fetchBundledPackage(ok))?.length).toBe(built.bytes.length);
    expect((await peekBundledHeader(ok))?.payload.snpCount).toBe(4);
    for (const f of [html, nf, boom]) { expect(await fetchBundledPackage(f)).toBeNull(); expect(await peekBundledHeader(f)).toBeNull(); }
  });
});

describe('worker core', () => {
  it('request handler: info, parse, profile', () => {
    const h = createHandler(DB);
    expect(h({ type: 'info' }).result).toMatchObject({ type: 'info', markerDb: DB.meta.version });
    const parsed = h({ type: 'parse', data: raw() });
    expect(parsed.result.type === 'parse' && parsed.result.summary.snps).toBe(4);
    const out = h({ type: 'profile', packed: parsed.result.type === 'parse' ? parsed.result.packed : new Uint8Array(), ctx: { pregnancyMode: 'off', sex: 'female' } });
    expect(out.result.type === 'profile' && out.result.profile.diagnostics.snps).toBe(4);
  });
  it('DNA sources use no network or storage APIs', () => {
    const dir = path.join(ROOT, 'src/lib/dna');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !['provision.ts', 'dnaStore.ts', 'useDnaProfile.ts', 'dnaPrefs.ts', 'importDna.ts'].includes(f));
    for (const f of files) {
      const code = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|sessionStorage|indexedDB/);
    }
  });
  it('parse + profile on a 100k-line synthetic file stays fast', () => {
    const file = randomMyHeritage(100_000);
    const t0 = performance.now();
    const { packed, summary } = parseRawDna(file);
    createHandler(DB)({ type: 'profile', packed, ctx: { pregnancyMode: 'off', sex: 'female' } });
    expect(summary.snps).toBe(100_000);
    // generous ceiling: it only guards against an accidental quadratic blow-up, never against a busy machine (3 s on an idle one is typical)
    expect(performance.now() - t0).toBeLessThan(30_000);
  }, 60_000);
});

describe('npm run dna:build (script)', () => {
  const script = path.join(ROOT, 'scripts/dna/build-package.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-dna-'));
  const synthetic = path.join(tmp, 'synthetic.csv');
  fs.writeFileSync(synthetic, raw());
  const real = path.join(tmp, 'other.csv');
  fs.writeFileSync(real, Buffer.from(raw()).toString('latin1').replace('SYNTHETIC-TEST-FIXTURE', 'not marked'));
  const run = (args: string[]) => spawnSync(process.execPath, [script, ...args], { cwd: ROOT, encoding: 'utf8', stdin: 'ignore' } as never);

  it('builds an encrypted package from a synthetic file with --test-pin, prints counts only, and the package opens', async () => {
    const out = path.join(tmp, 'out', 'dna.pkg.enc');
    const r = run([synthetic, '--test-pin', PIN, '--out', out]);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/SNPs packed:\s+4/);
    expect(r.stdout).toMatch(/Verified/);
    expect(r.stdout).not.toMatch(/rs429358|rs1801133|\bCT\b/);
    const bytes = new Uint8Array(fs.readFileSync(out));
    const opened = await openDnaPackage(bytes, PIN);
    expect(PackedGenotypes.fromBytes(opened.packed).count).toBe(4);
    expect(fs.statSync(out).mode & 0o077).toBe(0); // owner-only
  }, 90_000); // spawns node and derives the key with Argon2: slow when other workers load the machine
  it('refuses --test-pin for anything that is not a marked synthetic fixture', () => {
    const r = run([real, '--test-pin', PIN, '--out', path.join(tmp, 'x.enc')]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/synthetic/i);
    expect(fs.existsSync(path.join(tmp, 'x.enc'))).toBe(false);
  });
  it('without a terminal there is no way to supply a PIN (never from argv or env)', () => {
    const r = spawnSync(process.execPath, [script, real, '--out', path.join(tmp, 'y.enc')], { cwd: ROOT, encoding: 'utf8', input: '', env: { ...process.env, DNA_PIN: PIN, PIN } });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/terminal/i);
    expect(fs.existsSync(path.join(tmp, 'y.enc'))).toBe(false);
  });
  it('private/ and *.enc are gitignored, and nothing from "project WellBee/" is tracked', () => {
    const git = (...a: string[]) => execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: ROOT, encoding: 'utf8' });
    expect(git('check-ignore', 'private/dna.pkg.enc').trim()).toBe('private/dna.pkg.enc');
    expect(git('check-ignore', 'anything.enc').trim()).toBe('anything.enc');
    expect(git('ls-files', 'project WellBee').trim()).toBe('');
  });
});
