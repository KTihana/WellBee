import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { parseRawDna } from '../dna/formats.ts';
import { PackedGenotypes } from '../dna/packed.ts';
import { buildDnaProfile } from '../dna/profile.ts';
import { recommend } from '../dna/recommend.ts';
import { toMyHeritage } from '../dna/testFixtures.ts';
import type { MarkerDb } from '../dna/types.ts';
import { dnaFitness } from './dna.ts';
import { generatePlan } from './plan.ts';

interface M { id: string; rsid?: string; alleles?: string[]; effectAllele?: string; category: string }
const DB = (markersJson as unknown as { markers: M[] }).markers;

/** a profile from a fixture genotype file: `copies` effect alleles for each rsID, every other marker uncalled */
function profileFor(copies: Record<string, 0 | 1 | 2>) {
  const rows = Object.entries(copies).map(([rsid, n], i) => {
    const m = DB.find((x) => x.rsid === rsid)!;
    const eff = m.effectAllele!;
    const oth = m.alleles!.find((a) => a !== eff)!;
    return { rsid, chr: '1', pos: i + 1, gt: n === 2 ? eff + eff : n === 1 ? [eff, oth].sort().join('') : oth + oth };
  });
  return buildDnaProfile(PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed), { meta: { version: 't' }, markers: DB } as unknown as MarkerDb,
    { pregnancyMode: 'off', sex: 'female', now: '2026-11-11T00:00:00.000Z' });
}

describe('Fitness DNA through the shared API (fixture genotype files)', () => {
  it('no DNA, or nothing tested: no change at all', () => {
    expect(dnaFitness(null)).toBeNull();
    expect(dnaFitness(undefined)).toBeNull();
    expect(dnaFitness(profileFor({ rs4680: 1 }))).toBeNull();
    expect(generatePlan({ goals: [], dna: dnaFitness(null) })).toEqual(generatePlan({ goals: [] }));
  });
  it('ACTN3 power (strong): rep range 5-10 and a power lean, with the gene behind it', () => {
    const f = dnaFitness(profileFor({ rs1815739: 0 }))!;
    expect(f.repRange).toMatchObject({ min: 5, max: 10 });
    expect(f.repRange!.markers[0]).toMatchObject({ gene: 'ACTN3', evidence: 'strong' });
    expect(f.emphasis?.kind).toBe('power');
  });
  it('ACTN3 endurance: the wider 8-15 range and an endurance lean', () => {
    const f = dnaFitness(profileFor({ rs1815739: 2 }))!;
    expect(f.repRange).toMatchObject({ min: 8, max: 15 });
    expect(f.emphasis?.kind).toBe('endurance');
  });
  it('recovery and joint care come from moderate evidence (AMPD1, GDF5)', () => {
    const f = dnaFitness(profileFor({ rs17602729: 2, rs143383: 2 }))!;
    expect(f.recovery!.markers.map((m) => m.gene)).toContain('AMPD1');
    expect(f.warmUp!.markers.map((m) => m.gene)).toContain('GDF5');
    const p = generatePlan({ goals: [], dna: f });
    expect(p.warmUp).toBe(true);
  });
  it('preliminary evidence never changes a default: COL5A1 and PPARGC1A alone give nothing', () => {
    const p = profileFor({ rs12722: 2, rs8192678: 2 });
    expect(dnaFitness(p)).toBeNull();
    const r = recommend(p, 'fitness');
    expect(r.defaults).toEqual([]);
    expect(r.early.every((e) => e.evidence === 'preliminary')).toBe(true); // whatever is shown as early evidence is preliminary
  });
});
