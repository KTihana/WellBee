#!/usr/bin/env node
// Build the encrypted DNA package from a raw DNA file.
//
//   npm run dna:build                          reads "project WellBee/dna/MyHeritage_raw_dna_data.csv"
//   npm run dna:build -- path/to/raw.csv       any supported raw file (MyHeritage, 23andMe, Ancestry, FTDNA, LivingDNA, VCF, .zip, .gz)
//   npm run dna:build -- file --out some.enc   different output (default private/dna.pkg.enc, gitignored)
//
// The provisioning PIN is read from the terminal (no echo, typed twice, 6 to 12 digits). It is NEVER taken from argv or env.
// Only for automated tests: `--test-pin 123456`, accepted ONLY for files carrying the SYNTHETIC-TEST-FIXTURE marker.
// Output: counts only. Genotypes are never printed or written anywhere except inside the encrypted package.
//
// The parsing/packing/encryption code is the same TypeScript the app uses (src/lib/dna, src/lib/crypto), run directly by
// Node 24 type stripping, so there is no second implementation to drift.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeDnaPackage, openDnaPackage } from '../../src/lib/dna/pack.ts';
import { buildDnaProfile } from '../../src/lib/dna/profile.ts';
import { PackedGenotypes } from '../../src/lib/dna/packed.ts';
import { validatePin, MIN_PIN_LENGTH, MAX_PIN_LENGTH } from '../../src/lib/crypto/lock.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_RAW = path.join(ROOT, 'project WellBee', 'dna', 'MyHeritage_raw_dna_data.csv');
const DEFAULT_OUT = path.join(ROOT, 'private', 'dna.pkg.enc');
const SYNTHETIC_MARK = 'SYNTHETIC-TEST-FIXTURE';

function usage(code) {
  console.error('Usage: npm run dna:build -- [rawFile] [--out file]\n\nThe provisioning PIN is typed in the terminal (6-12 digits, asked twice, not shown).');
  process.exit(code);
}

function parseArgs(argv) {
  const a = { file: DEFAULT_RAW, out: DEFAULT_OUT, testPin: null, fileGiven: false };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--help' || x === '-h') usage(0);
    else if (x === '--out') a.out = path.resolve(argv[++i] ?? usage(2));
    else if (x === '--test-pin') a.testPin = argv[++i] ?? usage(2);
    else if (x.startsWith('--')) { console.error(`Unknown option ${x}`); usage(2); }
    else { a.file = path.resolve(x); a.fileGiven = true; }
  }
  return a;
}

/** Read a line from the TTY without echo. */
function readSecret(prompt) {
  return new Promise((resolve, reject) => {
    const { stdin, stderr } = process;
    if (!stdin.isTTY) { reject(new Error('A terminal is required to type the PIN (stdin is not a TTY). The PIN is never read from arguments or the environment.')); return; }
    stderr.write(prompt);
    let buf = '';
    const done = (fn, v) => { stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', onData); stderr.write('\n'); fn(v); };
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') return done(resolve, buf);
        if (c === '\u0003' || c === '\u0004') return done(reject, new Error('Cancelled.'));
        if (c === '\u007f' || c === '\b') buf = buf.slice(0, -1);
        else if (c >= ' ') buf += c;
      }
    };
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function askPin() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const pin = await readSecret(`Provisioning PIN (${MIN_PIN_LENGTH}-${MAX_PIN_LENGTH} digits): `);
    const v = validatePin(pin);
    if (v !== 'ok') { console.error(v === 'not-digits' ? 'Digits only.' : v === 'too-short' ? `At least ${MIN_PIN_LENGTH} digits.` : `At most ${MAX_PIN_LENGTH} digits.`); continue; }
    const again = await readSecret('Repeat the PIN: ');
    if (again !== pin) { console.error('The PINs do not match.'); continue; }
    return pin;
  }
  throw new Error('No valid PIN entered.');
}

const fmt = (n) => n.toLocaleString('en-US');

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(args.file)) { console.error(`Raw DNA file not found: ${path.relative(process.cwd(), args.file)}\nPass the path as an argument.`); process.exit(1); }
  const raw = new Uint8Array(fs.readFileSync(args.file));

  let pin;
  if (args.testPin !== null) {
    // Test-only path: refuse unless the file is a synthetic fixture (never her real file).
    const head = Buffer.from(raw.subarray(0, 4096)).toString('latin1');
    if (!head.includes(SYNTHETIC_MARK)) { console.error('--test-pin is only allowed with synthetic test fixtures. Re-run without it and type the PIN in the terminal.'); process.exit(2); }
    if (validatePin(args.testPin) !== 'ok') { console.error('Invalid test PIN.'); process.exit(2); }
    pin = args.testPin;
  } else {
    pin = await askPin();
  }

  const t0 = performance.now();
  const built = await makeDnaPackage(raw, pin);
  const s = built.summary;

  // Verify: decrypt with the same PIN and compare the structure (counts only).
  const opened = await openDnaPackage(built.bytes, pin);
  const packed = PackedGenotypes.fromBytes(opened.packed);
  opened.packageKey.fill(0);

  // Coverage against the marker DB: counts only.
  const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/dna/markers.json'), 'utf8'));
  const profile = buildDnaProfile(packed, db, { pregnancyMode: 'off', sex: 'female' });

  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(args.out, built.bytes, { mode: 0o600 });

  let ignored = 'unknown';
  try {
    execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', 'check-ignore', '-q', args.out], { cwd: ROOT, stdio: 'ignore' });
    ignored = 'yes';
  } catch (e) { ignored = e.status === 1 ? 'NO (add it to .gitignore before committing!)' : 'unknown'; }

  const k = built.header.kdf;
  console.log([
    '',
    `Format:        ${s.format}${s.chip ? ` (chip ${s.chip})` : ''}, build ${s.build}`,
    `Lines read:    ${fmt(s.lines)}   genotype rows: ${fmt(s.rows)}`,
    `SNPs packed:   ${fmt(s.snps)}   no-calls: ${fmt(s.noCalls)}   indels: ${fmt(s.indels)}   single-allele: ${fmt(s.hemizygous)}`,
    `Duplicates:    ${fmt(s.duplicates)} (${fmt(s.conflicts)} conflicting, stored as no-calls)   skipped rows: ${fmt(s.skipped)}`,
    `Markers:       ${fmt(profile.diagnostics.markersEvaluated)} usable in the database, ${fmt(profile.diagnostics.markersCalled)} called from this file, ${fmt(profile.notTested.length)} important tests not covered by the chip`,
    `Package:       ${path.relative(ROOT, args.out)}  ${fmt(built.bytes.length)} bytes  (AES-256-GCM, Argon2id m=${k.m} KiB t=${k.t} p=${k.p})`,
    `Verified:      decrypted again with the PIN, checksum and structure OK`,
    `Git-ignored:   ${ignored}`,
    `Time:          ${((performance.now() - t0) / 1000).toFixed(2)} s`,
    '',
    'Next: start the app, unlock, and enter this provisioning PIN once when asked. Keep the PIN; without it the package cannot be opened.',
  ].join('\n'));
}

main().catch((e) => { console.error(`\nError: ${e?.message ?? e}`); process.exit(1); });
