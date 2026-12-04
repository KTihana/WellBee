import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { parseRawDna } from './formats.ts';
import { PackedGenotypes } from './packed.ts';
import { buildDnaProfile } from './profile.ts';
import { toMyHeritage } from './testFixtures.ts';
import type { MarkerDb } from './types.ts';
import { nutritionExtras, numberFor, recommend, sectionOf, sleepTargets, type DnaSection, type MarkerSourceDb } from './recommend.ts';

interface M { id: string; rsid?: string; alleles?: string[]; effectAllele?: string; category: string }
const DB = (markersJson as unknown as { markers: M[] }).markers;
const SRC = markersJson as unknown as MarkerSourceDb;

/** genotype with `copies` effect alleles for each rsID (all other markers are left uncalled) */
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
const ids = (r: { defaults: { id: string }[] }) => r.defaults.map((x) => x.id);

describe('recommend: no DNA', () => {
  it('returns nothing for every section', () => {
    for (const s of ['nutrition', 'supplements', 'sleep', 'fitness', 'skincare', 'haircare', 'cycle'] as DnaSection[]) {
      expect(recommend(null, s)).toEqual({ section: s, defaults: [], early: [] });
      expect(recommend(undefined, s).defaults).toEqual([]);
    }
    expect(sleepTargets(null, () => undefined)).toBeUndefined();
    expect(nutritionExtras(null, { kcal: 2000 })).toEqual({ caffeineMgMax: null, addedSugarGMax: null, dhaEpaMg: null });
  });
});

describe('recommend: numeric nutrition targets (caffeine, DHA, added sugar)', () => {
  it('slow CYP1A2 lowers the caffeine cap from 400 to 200 mg, with the marker behind it; fast CYP1A2 changes nothing', () => {
    const slow = nutritionExtras(profileFor({ rs762551: 2 }), { kcal: 2000 }, SRC);
    expect(slow.caffeineMgMax?.baseline).toBe(400);
    expect(slow.caffeineMgMax?.amount).toBe(200);
    expect(slow.caffeineMgMax?.rec.why[0]).toMatchObject({ gene: 'CYP1A2', evidence: 'moderate' });
    expect(slow.caffeineMgMax?.rec.why[0].sources.length).toBeGreaterThan(0);
    expect(nutritionExtras(profileFor({ rs762551: 0 }), { kcal: 2000 }).caffeineMgMax).toBeNull();
  });
  it('pregnancy keeps the lower of the two caps (200 mg) and DNA never raises it', () => {
    expect(nutritionExtras(profileFor({ rs762551: 2 }), { pregnant: true }).caffeineMgMax).toBeNull();
    expect(nutritionExtras(profileFor({ rs762551: 1 }), { pregnant: true }).caffeineMgMax).toBeNull();
  });
  it('slow FADS1 conversion adds 250 mg to the EPA+DHA aim (250 -> 500)', () => {
    const e = nutritionExtras(profileFor({ rs174547: 2 }), {});
    expect(e.dhaEpaMg).toMatchObject({ baseline: 250, amount: 500 });
  });
  it('FGF21 lowers the free-sugar cap: 10 % of 2000 kcal = 50 g, minus the engine modifier; needs a calorie target', () => {
    const p = profileFor({ rs838133: 2 });
    const e = nutritionExtras(p, { kcal: 2000 });
    expect(e.addedSugarGMax?.baseline).toBe(50);
    expect(e.addedSugarGMax?.amount).toBeLessThan(50);
    expect(nutritionExtras(p, {}).addedSugarGMax).toBeNull();
  });
});

describe('recommend: evidence strength', () => {
  it('preliminary-only markers never change defaults; they appear only as early evidence', () => {
    const r = recommend(profileFor({ rs5751876: 2 }), 'sleep');
    expect(r.defaults.filter((d) => d.why.some((w) => w.gene === 'ADORA2A'))).toEqual([]);
    expect(r.early.some((d) => d.why.some((w) => w.gene === 'ADORA2A'))).toBe(true);
  });
  it('every default is backed by strong or moderate evidence', () => {
    const p = profileFor({ rs762551: 2, rs174547: 2, rs1805008: 1, rs1815739: 0, rs184039278: 1, rs4880: 0, rs2070600: 1 });
    for (const s of ['nutrition', 'supplements', 'sleep', 'fitness', 'skincare', 'haircare', 'cycle'] as DnaSection[]) {
      for (const d of recommend(p, s).defaults) {
        expect(d.evidence, d.id).not.toBe('preliminary');
        expect(d.why.length, d.id).toBeGreaterThan(0);
        expect(sectionOf(d.target), d.id).toBe(s);
      }
    }
  });
  it('sleep: slow CYP1A2 sets a 10 h caffeine cut-off', () => {
    const r = recommend(profileFor({ rs762551: 2 }), 'sleep');
    expect(numberFor(r, 'sleep.caffeineCutoffHoursBeforeBed', 8)).toMatchObject({ amount: 10 });
  });
});

describe('recommend: one topic once', () => {
  it('two FADS1 markers saying the same thing give ONE algal-oil recommendation with both markers as why lines', () => {
    const r = recommend(profileFor({ rs174547: 2, rs174537: 2 }), 'supplements');
    const algal = r.defaults.filter((d) => d.value === 'algal_oil_dha_epa');
    expect(algal).toHaveLength(1);
    expect(algal[0].why.map((w) => w.markerId).sort()).toEqual(['rs174537', 'rs174547']);
    expect(algal[0].evidence).toBe('strong');
  });
  it('no recommendation id repeats inside a section', () => {
    const p = profileFor({ rs762551: 2, rs174547: 2, rs174537: 2, rs2300478: 1, rs3923809: 2, rs4626664: 1, rs1805008: 1, rs1805009: 1, rs16891982: 2 });
    for (const s of ['nutrition', 'supplements', 'sleep', 'fitness', 'skincare', 'haircare', 'cycle'] as DnaSection[]) {
      const r = recommend(p, s);
      const all = [...ids(r), ...r.early.map((x) => x.id)];
      expect(new Set(all).size, s).toBe(all.length);
    }
    const sleep = recommend(p, 'sleep').defaults.filter((d) => d.value.toString().startsWith('restless_legs'));
    expect(new Set(sleep.map((d) => d.id)).size).toBe(sleep.length);
  });
});

describe('recommend: skin routing', () => {
  it('MC1R drives SPF 30+, the antioxidant serum comes from NQO1, and eye-colour/bone markers never reach the skin section', () => {
    const r = recommend(profileFor({ rs1805008: 1, rs1800566: 1, rs12913832: 2, rs1800012: 1 }), 'skincare', SRC);
    expect(numberFor(r, 'skin.spfMin', 15)).toMatchObject({ amount: 30 });
    expect(ids(r)).toContain('skin.routine|antioxidant_serum_vitamin_c_morning');
    const genes = r.defaults.flatMap((d) => d.why.map((w) => w.gene));
    expect(genes).not.toContain('HERC2');
    expect(genes).not.toContain('COL1A1');
  });
  it('hair care has no default recommendations (the hair-loss markers are unverified and hidden)', () => {
    expect(recommend(profileFor({ rs1805008: 1, rs3827760: 1 }), 'haircare').defaults).toEqual([]);
  });
});

describe('marker filing', () => {
  it('eye colour (HERC2) is filed under appearance, not skin or hair', () => {
    expect(DB.find((m) => m.id === 'rs12913832')!.category).toBe('appearance.eye');
    for (const m of DB) if (/^(skin|hair)\./.test(m.category)) expect(m.category).not.toMatch(/eye|height|earwax|taste/);
  });
});
