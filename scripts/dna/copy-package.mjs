#!/usr/bin/env node
// After `vite build`: copy the encrypted DNA package into dist/ when one exists, so the production bundle
// (and the Capacitor APK, which wraps dist/) contains it. The file is useless without the provisioning PIN.
// Prints no genotypes (it never opens the file).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = path.join(ROOT, 'private', 'dna.pkg.enc');
const dst = path.join(ROOT, 'dist', 'dna.pkg.enc');

if (!fs.existsSync(path.join(ROOT, 'dist'))) { console.error('dist/ not found: run vite build first'); process.exit(1); }
if (fs.existsSync(src)) {
  fs.copyFileSync(src, dst);
  console.log(`dna: copied private/dna.pkg.enc -> dist/dna.pkg.enc (${fs.statSync(dst).size} bytes, encrypted)`);
} else {
  fs.rmSync(dst, { force: true }); // never leave a stale package from an older build
  console.log('dna: no private/dna.pkg.enc, build has no bundled DNA package (run `npm run dna:build` first if you want one)');
}
