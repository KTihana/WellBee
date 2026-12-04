import { describe, expect, it } from 'vitest';
import { lowSunSeason, ranOutRecently, supplementRecs, type SuppInput } from './recommend.ts';
import { bleedingRecently, teethCareGaps } from '../teethRecommend.ts';
import { matches, ownsStrongActive } from '../skin/recommend.ts';
import type { CatalogProduct } from '../products/types.ts';

const base: SuppInput = { today: '2026-07-01', diet: 'omnivore', menstruates: false, pregnancy: 'off', labs: [], stack: [], listed: [], peptides: false };
const ids = (i: Partial<SuppInput>) => supplementRecs({ ...base, ...i }).map((r) => r.id);
const lab = (analyte: string, value: number, unit = 'x') => [{ id: 'r', date: '2026-10-01', createdAt: '2026-10-01T08:00:00Z', results: [{ analyte, value, unit }] }];
const owned = (name: string, extra: object = {}) => ({ id: `s-${name}`, name, ownedOn: '2026-01-01' as const, ...extra });

describe('creatine suggestion', () => {
  it('only for a strength goal, as a nice-to-have, never in pregnancy, never when she has it', () => {
    expect(ids({})).not.toContain('creatine');
    expect(ids({ goals: ['skin', 'sleep'] })).not.toContain('creatine');
    const r = supplementRecs({ ...base, goals: ['strength'] }).find((x) => x.id === 'creatine');
    expect(r).toMatchObject({ need: 'nice', kind: 'buy', supp: { en: 'Creatine monohydrate' } });
    expect(r!.sources.length).toBeGreaterThan(0);
    expect(ids({ goals: ['strength'], pregnancy: 'trying' })).not.toContain('creatine');
    expect(ids({ goals: ['strength'], stack: [owned('Kreatin monohidrat')] })).not.toContain('creatine');
    expect(ids({ goals: ['strength'], listed: ['Creatine'] })).not.toContain('creatine');
  });
});

describe('supplement suggestions', () => {
  it('vegetarian and vegan get B12, omnivores do not', () => {
    expect(ids({ diet: 'vegetarian' })).toContain('b12');
    expect(ids({ diet: 'vegan' })).toContain('b12');
    expect(ids({ diet: 'omnivore' })).not.toContain('b12');
  });
  it('a normal B12 lab removes it for vegetarians, not for vegans', () => {
    expect(ids({ diet: 'vegetarian', labs: lab('b12', 400) })).not.toContain('b12');
    expect(ids({ diet: 'vegan', labs: lab('b12', 400) })).toContain('b12');
  });
  it('vitamin D in winter at the default latitude, not in summer', () => {
    expect(ids({ today: '2026-12-01' })).toContain('vitD');
    expect(ids({ today: '2026-07-01' })).not.toContain('vitD');
    expect(lowSunSeason('2026-04-30')).toBe(true);
    expect(lowSunSeason('2026-05-01')).toBe(false);
    expect(lowSunSeason('2026-12-01', 10)).toBe(false); // near the equator
  });
  it('a low D lab suggests it in any season with a doctor line; a normal one does not', () => {
    const r = supplementRecs({ ...base, today: '2026-07-01', labs: lab('vitamin_d', 30, 'nmol/L') }).find((x) => x.id === 'vitD');
    expect(r?.reasons.map((x) => x.key)).toEqual(expect.arrayContaining(['dLow', 'dDoctor']));
    expect(ids({ today: '2026-12-01', labs: lab('vitamin_d', 80, 'nmol/L') })).not.toContain('vitD');
    expect(ids({ labs: lab('vitamin_d', 12, 'ng/mL') })).toContain('vitD'); // 12 ng/mL is about 30 nmol/L: low
  });
  it('DNA vitamin D watch is mentioned in the reasons', () => {
    const r = supplementRecs({ ...base, today: '2026-12-01', dna: { suggest: [], avoid: [], watch: ['vitamin_d_25oh'] } }).find((x) => x.id === 'vitD');
    expect(r?.reasons.some((x) => x.key.startsWith('dna'))).toBe(true);
  });
  it('no ferritin lab: ask for the test, never iron', () => {
    const out = supplementRecs({ ...base, diet: 'vegetarian', menstruates: true });
    expect(out.find((r) => r.id === 'ironTest')?.kind).toBe('note');
    expect(out.some((r) => r.id === 'iron')).toBe(false);
    expect(supplementRecs({ ...base, diet: 'omnivore', menstruates: true }).some((r) => r.id === 'ironTest')).toBe(false);
  });
  it('iron only with a low ferritin', () => {
    expect(ids({ diet: 'vegetarian', menstruates: true, labs: lab('ferritin', 8, 'µg/L') })).toContain('iron');
    expect(ids({ diet: 'vegetarian', menstruates: true, labs: lab('ferritin', 60, 'µg/L') })).not.toEqual(expect.arrayContaining(['iron', 'ironTest']));
  });
  it('algae omega-3 when there is no fish; DNA FADS adds a reason', () => {
    expect(ids({ diet: 'vegetarian' })).toContain('omega3');
    expect(ids({ diet: 'pescatarian' })).not.toContain('omega3');
    const r = supplementRecs({ ...base, diet: 'vegan', dna: { suggest: ['algal_oil_dha_epa'], avoid: [], watch: [] } }).find((x) => x.id === 'omega3');
    expect(r?.reasons.some((x) => x.key === 'dnaO3')).toBe(true);
  });
  it('trying: folic acid plus a flag for an owned not-for-pregnancy supplement (Hericium)', () => {
    const out = supplementRecs({ ...base, pregnancy: 'trying', stack: [owned('Hericium', { pregnancySafe: false })] });
    expect(out.map((r) => r.id)).toContain('folate');
    expect(out.some((r) => r.id.startsWith('preg:') && r.kind === 'note')).toBe(true);
    expect(supplementRecs({ ...base, pregnancy: 'trying', stack: [owned('Lion\'s mane')] }).some((r) => r.id.startsWith('preg:'))).toBe(true);
    expect(ids({ pregnancy: 'off', stack: [owned('Hericium', { pregnancySafe: false })] })).toEqual([]);
  });
  it('iodine only with non-iodised salt', () => {
    expect(ids({ saltNotIodised: true })).toContain('iodine');
    expect(ids({ saltNotIodised: false })).not.toContain('iodine');
    expect(ids({})).not.toContain('iodine');
  });
  it('owned, listed and recently ran-out items are skipped', () => {
    const win = { today: '2026-12-01', diet: 'vegan' as const };
    expect(ids({ ...win, stack: [owned('Vitamin D3 + K2')] })).not.toContain('vitD');
    expect(ids({ ...win, listed: ['Vitamin B12'] })).not.toContain('b12');
    expect(ids({ ...win, stack: [owned('Vitamin B12', { ranOutAt: '2026-11-20' })] })).not.toContain('b12'); // ran out 11 days ago
    expect(ids({ ...win, stack: [owned('Vitamin B12', { ranOutAt: '2026-10-01' })] })).toContain('b12'); // long ago: suggested again
    expect(ids({ ...win, dismissed: new Set(['b12']) })).not.toContain('b12');
    expect(ranOutRecently('2026-11-01', '2026-11-30')).toBe(true);
    expect(ranOutRecently('2026-11-01', '2026-12-01')).toBe(false);
  });
  it('no zinc, magnesium or multivitamin by default; a protein line with peptides, no supplement', () => {
    const all = supplementRecs({ ...base, today: '2026-12-01', diet: 'vegan', menstruates: true, peptides: true });
    expect(all.some((r) => /zinc|magnes|multi/i.test(r.supp?.en ?? ''))).toBe(false);
    expect(all.find((r) => r.id === 'protein')?.kind).toBe('note');
    expect(supplementRecs(base)).toEqual([]);
  });
});

describe('care suggestions', () => {
  const ticks = (b: 'none' | 'little' | 'lot', date = '2026-11-10') => [{ date, bleeding: b }];
  it('bleeding gums: interdental brushes come first as a health need, with an old brush replaced', () => {
    expect(bleedingRecently(ticks('little'), '2026-11-13')).toBe(true);
    expect(bleedingRecently(ticks('little', '2026-10-01'), '2026-11-13')).toBe(false);
    expect(bleedingRecently(ticks('none'), '2026-11-13')).toBe(false);
    const g = teethCareGaps({ products: [{ type: 'toothpaste' }, { type: 'brush' }, { type: 'scraper' }], bleeding: true, brushOld: true });
    expect(g[0]).toMatchObject({ id: 'noBetween', type: 'interdental', health: true });
    expect(g.some((x) => x.id === 'newBrush')).toBe(true);
  });
  it('no bleeding: interdental is a plain routine gap', () => {
    expect(teethCareGaps({ products: [{ type: 'toothpaste' }, { type: 'scraper' }], bleeding: false, brushOld: false })[0]).toMatchObject({ id: 'noBetween', health: false });
  });
  const p = (name: string, type: string, inci: string[] = []): CatalogProduct => ({ brand: 'b', brandName: 'B', name, type, ean: '', inci, source: { kind: 'none', url: '' } });
  it('never a second strong active: an owned retinoid keeps retinoid products out of the matches', () => {
    const shelf = [{ type: 'retinoid' as const }];
    expect(ownsStrongActive(shelf)).toBe(true);
    expect(ownsStrongActive([{ type: 'cleanser' as const }])).toBe(false);
    const cat = [p('Gentle', 'moisturiser'), p('Retinol cream', 'moisturiser', ['Aqua', 'Retinol'])];
    expect(matches({ type: 'moisturiser' }, cat, [], 'off', 3).map((x) => x.name)).toContain('Retinol cream');
    // 'trying' is how the screen keeps actives out once one is owned
    expect(matches({ type: 'moisturiser' }, cat, [], 'trying', 3).map((x) => x.name)).toEqual(['Gentle']);
  });
});
