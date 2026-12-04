import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import valuesEn from '../dna/values.en.json';
import valuesHr from '../dna/values.hr.json';
import { parseRawDna } from '../../lib/dna/formats.ts';
import { PackedGenotypes } from '../../lib/dna/packed.ts';
import { buildDnaProfile } from '../../lib/dna/profile.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import type { MarkerDb } from '../../lib/dna/types.ts';
import { recommend } from '../../lib/dna/recommend.ts';
import { dnaForFlag, dnaForPhase } from './dnaCycle.ts';

interface M { id: string; rsid?: string; alleles?: string[]; effectAllele?: string }
const DB = (markersJson as unknown as { markers: M[] }).markers;
const recsFor = (copies: Record<string, 0 | 1 | 2>) => {
  const rows = Object.entries(copies).map(([rsid, n], i) => {
    const m = DB.find((x) => x.rsid === rsid)!; const eff = m.effectAllele!; const oth = m.alleles!.find((a) => a !== eff)!;
    return { rsid, chr: '1', pos: i + 1, gt: n === 2 ? eff + eff : n === 1 ? [eff, oth].sort().join('') : oth + oth };
  });
  const p = buildDnaProfile(PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed), { meta: { version: 't' }, markers: DB } as unknown as MarkerDb,
    { pregnancyMode: 'off', sex: 'female', now: '2026-11-12T00:00:00.000Z' });
  return recommend(p, 'cycle');
};

describe('cycle DNA lines', () => {
  it('no DNA -> nothing at all', () => {
    const none = recommend(null, 'cycle');
    expect(dnaForPhase(none, 'luteal')).toEqual([]);
    expect(dnaForFlag(none, 'pain')).toEqual([]);
  });
  it('phase lines come only from rules the marker DB ties to that phase; strong/moderate lines are not "early"', () => {
    const r = recsFor({ rs38055: 1, rs138726443: 1 });
    expect(dnaForPhase(r, 'luteal').map((l) => l.rec.value)).toContain('acne_flares_late_luteal_phase');
    expect(dnaForPhase(r, 'menstrual').map((l) => l.rec.value)).toContain('skin_dryness_flares_menstrual_phase');
    expect(dnaForPhase(r, 'ovulatory')).toEqual([]);
    for (const l of dnaForPhase(r, 'luteal')) expect(l.early).toBe(l.rec.evidence === 'preliminary');
  });
  it('flag cards get the endometriosis-locus finding with its markers behind it', () => {
    const r = recsFor({ rs7521902: 1, rs10859871: 1, rs1537377: 1 });
    const pain = dnaForFlag(r, 'pain');
    expect(pain.length).toBeGreaterThan(0);
    expect(pain.every((l) => l.rec.why.length > 0)).toBe(true);
  });
  it('every slug used has a sentence in EN and HR', () => {
    for (const s of ['skin_dryness_flares_menstrual_phase', 'longer_follicular_phase_possible', 'luteal_fibre_and_cruciferous_for_estrogen_clearance', 'acne_flares_late_luteal_phase', 'luteal_phase_spotting_and_short_luteal_notes', 'pcos_signs_irregular_cycles_acne_hirsutism', 'cycle_changes_before_45', 'severe_pelvic_pain_or_heavy_bleeding', 'track_pain_flow_for_doctor_visit']) {
      expect((valuesEn as Record<string, string>)[s], s).toBeTruthy();
      expect((valuesHr as Record<string, string>)[s], s).toBeTruthy();
    }
  });
});
