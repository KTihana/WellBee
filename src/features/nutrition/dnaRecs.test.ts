import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { parseRawDna } from '../../lib/dna/formats.ts';
import { PackedGenotypes } from '../../lib/dna/packed.ts';
import { buildDnaProfile } from '../../lib/dna/profile.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import type { MarkerDb } from '../../lib/dna/types.ts';
import { nutritionExtras, recommend } from '../../lib/dna/recommend.ts';
import { plainFor } from '../dna/plain.ts';

interface M { rsid?: string; alleles?: string[]; effectAllele?: string }
const DB = (markersJson as unknown as { markers: M[] }).markers;
const profileFor = (copies: Record<string, 0 | 1 | 2>) => {
  const rows = Object.entries(copies).map(([rsid, n], i) => {
    const m = DB.find((x) => x.rsid === rsid)!; const eff = m.effectAllele!; const oth = m.alleles!.find((a) => a !== eff)!;
    return { rsid, chr: '1', pos: i + 1, gt: n === 2 ? eff + eff : n === 1 ? [eff, oth].sort().join('') : oth + oth };
  });
  return buildDnaProfile(PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed), { meta: { version: 't' }, markers: DB } as unknown as MarkerDb,
    { pregnancyMode: 'off', sex: 'female', now: '2026-11-12T00:00:00.000Z' });
};

describe('Nutrition and Supplements DNA wiring (fixture DNA)', () => {
  it('no DNA: no extras, no recs, nothing to show', () => {
    expect(nutritionExtras(null, { kcal: 2000 })).toEqual({ caffeineMgMax: null, addedSugarGMax: null, dhaEpaMg: null });
    expect(recommend(null, 'supplements').defaults).toEqual([]);
  });
  it('slow caffeine + slow FADS1: caffeine 400 -> 200 mg and EPA+DHA 250 -> 500 mg, each with a gene line that has plain words in EN and HR', () => {
    const p = profileFor({ rs762551: 2, rs174547: 2 });
    const x = nutritionExtras(p, { kcal: 2000 });
    expect(x.caffeineMgMax).toMatchObject({ baseline: 400, amount: 200 });
    expect(x.dhaEpaMg).toMatchObject({ baseline: 250, amount: 500 });
    for (const n of [x.caffeineMgMax!, x.dhaEpaMg!]) {
      for (const w of n.rec.why) {
        const tr = p.contributions.find((c) => c.markerId === w.markerId)!.trace;
        for (const lang of ['en', 'hr']) expect(plainFor({ id: w.markerId, composite: tr.copies === undefined, copies: tr.copies, genotype: w.genotype }, lang), `${w.markerId} ${lang}`).not.toBeNull();
      }
    }
  });
  it('supplement suggestions: algal oil comes from solid evidence; early evidence stays in `early`', () => {
    const r = recommend(profileFor({ rs174547: 2 }), 'supplements');
    expect(r.defaults.some((d) => d.target === 'supplements.suggest' && String(d.value).startsWith('algal_oil'))).toBe(true);
    expect(r.defaults.every((d) => d.evidence !== 'preliminary')).toBe(true);
    expect(r.early.every((d) => d.evidence === 'preliminary')).toBe(true);
  });
});
