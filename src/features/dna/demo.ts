/**
 * DEV ONLY (imported solely behind `import.meta.env.DEV`, so it is absent from production builds).
 * Builds a SYNTHETIC genotype from the marker DB. It is not derived from any person's data and never reads private/ or the
 * user's DNA file. SNPs of the same gene or LD group get the same number of effect-allele copies, so the demo is biologically
 * consistent (no "persistence" next to "non-persistence"); rare tiers (clinical, carrier) are mostly 0 copies.
 * A few important markers are left out so the "Not tested on your chip" card has something to show.
 */
import { parseRawDna } from '../../lib/dna/formats.ts';
import { PackedGenotypes } from '../../lib/dna/packed.ts';
import { buildDnaProfile } from '../../lib/dna/profile.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import type { DnaProfile, MarkerDb } from '../../lib/dna/types.ts';
import type { DbMarker } from './view.ts';

const LEFT_OUT = new Set(['rs429358', 'rs7412', 'rs1800562', 'rs6025']); // APOE, HFE C282Y, Factor V Leiden
const RARE_TIERS = new Set(['clinical', 'carrier']);

const hash = (s: string): number => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

/** effect-allele copies for a gene/LD group: common tiers 45% / 40% / 15% for 0 / 1 / 2, rare tiers 85% / 15% / 0% */
export function demoCopies(group: string, rare: boolean): 0 | 1 | 2 {
  const k = hash(group) % 20;
  if (rare) return k < 17 ? 0 : 1;
  return k < 9 ? 0 : k < 17 ? 1 : 2;
}

export function demoGenotypeRows(markers: DbMarker[]): { rsid: string; chr: string; pos: number; gt: string }[] {
  const rows: { rsid: string; chr: string; pos: number; gt: string }[] = [];
  const seen = new Set<string>();
  for (const m of markers) {
    if (!m.rsid || !m.alleles || m.alleles.length < 2 || seen.has(m.rsid) || LEFT_OUT.has(m.rsid)) continue;
    seen.add(m.rsid);
    const effect = m.effectAllele && m.alleles.includes(m.effectAllele) ? m.effectAllele : m.alleles[1];
    const other = m.alleles.find((a) => a !== effect) ?? m.alleles[0];
    const copies = demoCopies(m.ldGroup || m.gene, RARE_TIERS.has(m.tier));
    rows.push({ rsid: m.rsid, chr: '1', pos: rows.length + 1, gt: copies === 0 ? other + other : copies === 1 ? [other, effect].sort().join('') : effect + effect });
  }
  return rows;
}

export function buildDemoProfile(markers: DbMarker[]): DnaProfile {
  const packed = PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(demoGenotypeRows(markers))).packed);
  return buildDnaProfile(packed, { meta: { version: 'demo' }, markers } as unknown as MarkerDb, { pregnancyMode: 'off', sex: 'female' });
}
