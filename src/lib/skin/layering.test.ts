import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import { clashPairs, stepClash, defaultUse, facetsOf, rankOf, RULE_SOURCES, rulesFor, skinNote } from './layering.ts';
import { findClashes } from './clash.ts';
import { forNight, suggest } from './suggest.ts';
import { planNights } from './plan.ts';

const P = (type: SkinProduct['type'], name: string, ingredients: string[] = [], extra: Partial<SkinProduct> = {}): SkinProduct =>
  ({ id: `p-${name}`, createdAt: '', updatedAt: '', name, type, info: { ingredients }, ...extra });
const ha = P('other', 'HA 2%', ['Aqua', 'Sodium Hyaluronate', 'Pentylene Glycol']);
const niac = P('niacinamide', 'Niacinamide 10%', ['Aqua', 'Niacinamide', 'Zinc PCA']);
const retinol = P('retinoid', 'Retinol 0.5%', ['Squalane', 'Retinol']);
const glycolic = P('aha', 'Glycolic Toner', ['Aqua', 'Glycolic Acid']);
const cleanser = P('cleanser', 'CeraVe cleanser', ['Aqua', 'Glycerin']);
const cream = P('moisturiser', 'CeraVe cream', ['Aqua', 'Glycerin', 'Ceramide NP']);
const spf = P('spf', 'SPF 50', ['Zinc Oxide']);
const vitc = P('vitc', 'Vitamin C', ['Ascorbic Acid']);
const shelf = [spf, cream, retinol, niac, ha, glycolic, vitc, cleanser];
const names = (l: SkinProduct[]) => l.map((p) => p.name);

describe('layering order', () => {
  it('morning: cleanser, at most two supporting serums (vitamin C and niacinamide first), moisturiser, SPF last', () => {
    expect(names(suggest(shelf, 'am'))).toEqual(['CeraVe cleanser', 'Vitamin C', 'Niacinamide 10%', 'CeraVe cream', 'SPF 50']);
  });
  it('evening: exfoliating acid right after the cleanser, retinoid after the serums, then moisturiser', () => {
    expect(names(suggest(shelf, 'pm'))).toEqual(['CeraVe cleanser', 'Glycolic Toner', 'HA 2%', 'Niacinamide 10%', 'Retinol 0.5%', 'CeraVe cream']); // the glycolic toner is an active (not a supporting serum): HA + niacinamide are the two
  });
  it('a hyaluronic serum goes before the treatment serums, a plain "other" after them', () => {
    expect(rankOf(ha)).toBeLessThan(rankOf(vitc));
    expect(rankOf(P('other', 'Peptides', ['Aqua', 'Tripeptide']))).toBeGreaterThan(rankOf(niac));
  });
});

describe('morning or evening', () => {
  it('vitamin C and SPF are morning; retinoid and exfoliating acid are evening', () => {
    expect([defaultUse(vitc), defaultUse(spf), defaultUse(retinol), defaultUse(glycolic)]).toEqual(['am', 'am', 'pm', 'pm']);
  });
  it('hydrators, niacinamide, cleanser and moisturiser are both', () => {
    expect([ha, niac, cleanser, cream].map(defaultUse)).toEqual(['both', 'both', 'both', 'both']);
  });
  it('an "other" product with retinol in its ingredients is evening; with ascorbic acid it is morning', () => {
    expect(defaultUse(P('other', 'Night serum', ['Aqua', 'Retinal']))).toBe('pm');
    expect(defaultUse(P('other', 'Bright serum', ['Aqua', 'Ascorbic Acid']))).toBe('am');
  });
  it('her own choice always wins', () => {
    expect(suggest([P('niacinamide', 'N', [], { use: 'pm' })], 'am')).toEqual([]);
  });
});

describe('dry or damp skin', () => {
  it('retinoid on dry skin; hyaluronic acid and hydrating toner on damp skin; nothing for the rest', () => {
    expect(skinNote(retinol)).toEqual({ note: 'dry', rule: 'dryRetinoid' });
    expect(skinNote(ha)).toEqual({ note: 'damp', rule: 'dampHydrator' });
    expect(skinNote(P('toner', 'Hydrating toner', ['Aqua', 'Glycerin']))?.note).toBe('damp');
    expect([cleanser, cream, spf, niac, vitc, glycolic].map(skinNote)).toEqual([null, null, null, null, null, null]);
  });
  it('an acid toner is not a damp-skin product even with hyaluronic acid in it', () => {
    expect(skinNote(P('aha', 'Acid toner', ['Glycolic Acid', 'Sodium Hyaluronate']))).toBeNull();
  });
});

describe('clashes and alternate nights', () => {
  it('retinoid + exfoliating acid in one routine is flagged; the nights plan never puts them together', () => {
    expect(clashPairs([retinol, glycolic])).toEqual(['clashRetinoidAcid']);
    expect(findClashes([retinol, glycolic], 'off', true)).toEqual([{ id: 'retinoidAcid', level: 'warn' }]);
    const nights = planNights({ start: '2026-11-09', days: 14, have: { R: true, G: true, A: false } });
    expect(nights.every((n, i) => n.night === 'C' || nights[i + 1]?.night === 'C' || i === nights.length - 1)).toBe(true);
    const evenings = nights.map((n) => forNight(suggest([retinol, glycolic, cleanser], 'pm'), n.night, 'pm'));
    expect(evenings.every((l) => !(l.includes(retinol) && l.includes(glycolic)))).toBe(true);
    expect(nights.some((n) => n.night === 'R') && nights.some((n) => n.night === 'G')).toBe(true);
  });
  it('retinoid + benzoyl peroxide: flagged together, and the peroxide product stays off retinoid nights', () => {
    const bpo = P('other', 'Spot gel', ['Aqua', 'Benzoyl Peroxide']);
    expect(clashPairs([retinol, bpo])).toEqual(['clashRetinoidBpo']);
    const pm = suggest([retinol, bpo, cleanser], 'pm');
    expect(names(forNight(pm, 'R', 'pm'))).not.toContain('Spot gel');
    expect(names(forNight(pm, 'C', 'pm'))).toContain('Spot gel');
  });
  it('one product with retinol and acid is not a pair; vitamin C with acid is not flagged (no source)', () => {
    expect(clashPairs([P('retinoid', 'Both', ['Retinol', 'Glycolic Acid'])])).toEqual([]);
    expect(clashPairs([vitc, glycolic])).toEqual([]);
  });
});

describe('step clash line', () => {
  const bpo = P('other', 'Spot gel', ['Benzoyl Peroxide']);
  it('an acid or peroxide step is marked when a retinoid is on the shelf but not in the routine', () => {
    expect(stepClash(glycolic, shelf, [cleanser, glycolic])).toEqual({ pair: 'clashRetinoidAcid', other: 'retinoid' });
    expect(stepClash(bpo, [retinol, bpo], [bpo])).toEqual({ pair: 'clashRetinoidBpo', other: 'retinoid' });
    expect(stepClash(retinol, shelf, [retinol])).toEqual({ pair: 'clashRetinoidAcid', other: 'acid' });
  });
  it('no line without a partner, or when the partner is in the same routine (the card warns then)', () => {
    expect(stepClash(glycolic, [glycolic, cleanser], [glycolic])).toBeNull();
    expect(stepClash(glycolic, shelf, [glycolic, retinol])).toBeNull();
    expect(stepClash(cream, shelf, [cream])).toBeNull();
  });
});

describe('pregnancy', () => {
  it('flags retinoids (also by ingredient) and strong acids; azelaic, niacinamide, vitamin C and SPF are fine', () => {
    expect(findClashes([P('other', 'Night serum', ['Retinal'])], 'pregnant').map((c) => c.id)).toEqual(['pregRetinoid']);
    expect(findClashes([glycolic], 'trying').map((c) => c.id)).toEqual(['pregAcid']);
    expect(findClashes([niac, vitc, spf, P('azelaic', 'Azelaic', ['Azelaic Acid'])], 'pregnant')).toEqual([]);
  });
  it('the plan leaves the retinoid night out', () => {
    const nights = planNights({ start: '2026-11-09', days: 14, have: { R: true, G: false, A: false }, pregnancy: 'pregnant' });
    expect(nights.some((n) => n.night === 'R')).toBe(false);
  });
});

describe('sources', () => {
  it('every rule names at least one https source; the rules behind a routine are listed', () => {
    for (const r of Object.values(RULE_SOURCES)) { expect(r.sources.length).toBeGreaterThan(0); for (const s of r.sources) expect(s.url).toMatch(/^https:\/\//); }
    expect(rulesFor([cleanser, vitc, spf], 'am')).toEqual(['order', 'amVitc', 'amSpf']);
    expect(rulesFor([cleanser, retinol, ha], 'pm')).toEqual(['order', 'pmRetinoid', 'dryRetinoid', 'dampHydrator']);
    expect(facetsOf(cream).size).toBe(0);
  });
});
