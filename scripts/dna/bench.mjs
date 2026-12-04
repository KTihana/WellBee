#!/usr/bin/env node
// Benchmark: parse + pack + profile on a SYNTHETIC 600k-line file (random genotypes, no personal data).
//   npm run dna:bench [-- rows]
import { randomMyHeritage } from '../../src/lib/dna/testFixtures.ts';
import { parseRawDna } from '../../src/lib/dna/formats.ts';
import { PackedGenotypes } from '../../src/lib/dna/packed.ts';
import { buildDnaProfile } from '../../src/lib/dna/profile.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rows = Number(process.argv[2]) || 600_000;
const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/dna/markers.json'), 'utf8'));

// plant the real marker rsIDs (with synthetic alleles) so the matcher and rule engine have real work to do
const planted = [];
db.markers.forEach((m, i) => {
  if (!m.rsid || m.type || !m.alleles || m.alleles.some((a) => a.length !== 1) || !/^rs\d+$/.test(m.rsid)) return;
  const a = i % 3 ? m.effectAllele : m.otherAllele;
  planted.push(`"${m.rsid}","1","1","${a}${i % 5 ? a : m.otherAllele}"\n`);
});
const base = randomMyHeritage(rows - planted.length);
const extra = new TextEncoder().encode(planted.join(''));
const file = new Uint8Array(base.length + extra.length);
file.set(base); file.set(extra, base.length);
const ms = (name, f) => { const t = performance.now(); const r = f(); console.log(`${name.padEnd(34)} ${(performance.now() - t).toFixed(0).padStart(6)} ms`); return r; };
for (let round = 1; round <= 3; round++) {
  console.log(`--- round ${round}: ${rows.toLocaleString()} lines, ${(file.length / 1e6).toFixed(1)} MB`);
  const { packed, summary } = ms('parse + sort + pack', () => parseRawDna(file));
  const p = ms('open packed blob', () => PackedGenotypes.fromBytes(packed));
  const prof = ms('build profile (all markers)', () => buildDnaProfile(p, db, { pregnancyMode: 'off', sex: 'female' }));
  console.log(`markers called ${prof.diagnostics.markersCalled}/${prof.diagnostics.markersEvaluated}, contributions ${prof.contributions.length}, not tested ${prof.notTested.length}`);
  ms('lookup 1,000 rsIDs', () => { let h = 0; for (let i = 0; i < 1000; i++) h += p.get('rs' + (1000 + i * 7919)) ? 1 : 0; return h; });
  console.log(`SNPs ${summary.snps.toLocaleString()}, packed ${(packed.length / 1e6).toFixed(2)} MB`);
}
