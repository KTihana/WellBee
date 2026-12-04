import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import { buildRoutine } from './routine.ts';
import { planNights } from './plan.ts';
import { haveFrom } from './plan.ts';
import { effective, roleOf, suggest, MAX_SUPPORT } from './suggest.ts';

const P = (type: SkinProduct['type'], name: string, ingredients: string[] = [], extra: Partial<SkinProduct> = {}): SkinProduct =>
  ({ id: `p-${name}`, createdAt: '2026-01-01', updatedAt: '', name, type, info: { ingredients }, ...extra });
/** The big shelf: cleanser, scrub, retinoid, azelaic, niacinamide, hyaluronic serum, moisturiser, SPF, eye cream, oil, plus a second moisturiser and a second hydrating serum. */
const shelf = [
  P('cleanser', 'Cleanser'), P('scrub', 'Facial scrub'), P('retinoid', 'Retinol serum'), P('azelaic', 'Azelaic 10%'), P('niacinamide', 'Niacinamide'),
  P('other', 'Hyaluronic serum', ['Aqua', 'Sodium Hyaluronate']), P('moisturiser', 'Moisturiser'), P('spf', 'SPF 50'), P('other', 'Eye cream'), P('oil', 'Face oil'),
  P('moisturiser', 'Rich cream', [], { createdAt: '2020-01-01' }), P('other', 'Hydra gel serum', ['Aqua', 'Hyaluronic Acid'], { createdAt: '2020-01-01' }),
];
const names = (night: 'R' | 'G' | 'A' | 'C', when: 'am' | 'pm' = 'pm') => buildRoutine({ when, night, products: shelf }).map((s) => s.product?.name ?? s.key);

describe('one evening with the big shelf', () => {
  it('roles: a hydrating serum, an eye cream and a plain other are three different roles', () => {
    expect(roleOf(shelf[5])).toBe('other:ha'); expect(roleOf(shelf[8])).toBe('other:eye'); expect(roleOf(P('other', 'Peptide mask'))).toBe('other'); expect(roleOf(shelf[2])).toBe('retinoid');
  });
  it('retinoid night: cleanse, ONE active, at most two serums, moisturiser, eye cream and oil', () => {
    expect(names('R')).toEqual(['Cleanser', 'Hyaluronic serum', 'Niacinamide', 'Eye cream', 'Retinol serum', 'Moisturiser', 'Face oil']);
  });
  it('exfoliating night: the scrub (never with the retinoid or azelaic)', () => {
    const n = names('G'); expect(n).toContain('Facial scrub'); expect(n).not.toContain('Retinol serum'); expect(n).not.toContain('Azelaic 10%');
  });
  it('azelaic night and recovery night: one active at most, none on recovery', () => {
    const a = names('A'); expect(a).toContain('Azelaic 10%'); expect(a).not.toContain('Retinol serum'); expect(a).not.toContain('Facial scrub');
    expect(names('C')).toEqual(['Cleanser', 'Hyaluronic serum', 'Niacinamide', 'Eye cream', 'Moisturiser', 'Face oil']);
  });
  it('every evening has at most one active, at most two supporting serums and one moisturiser', () => {
    const actives = new Set(['retinoid', 'azelaic', 'aha', 'scrub']);
    for (const night of ['R', 'G', 'A', 'C'] as const) {
      const steps = buildRoutine({ when: 'pm', night, products: shelf }).flatMap((s) => (s.product ? [s.product] : []));
      expect(steps.filter((p) => actives.has(p.type)).length).toBeLessThanOrEqual(1);
      expect(steps.filter((p) => ['niacinamide', 'toner', 'vitc'].includes(p.type) || roleOf(p) === 'other:ha').length).toBeLessThanOrEqual(MAX_SUPPORT);
      expect(steps.filter((p) => p.type === 'moisturiser')).toHaveLength(1);
    }
  });
  it('the over-the-cap products and the duplicates stay on the shelf (the newer product of a role wins)', () => {
    const list = effective(shelf, 'pm', null).map((p) => p.name);
    expect(list).toContain('Moisturiser'); expect(list).not.toContain('Rich cream');
    expect(list).toContain('Hyaluronic serum'); expect(list).not.toContain('Hydra gel serum');
  });
  it('the morning: cleanse, supporting serums (at most two), moisturiser, SPF; nothing from the evening', () => {
    const am = names('C', 'am');
    expect(am).toEqual(['Cleanser', 'Hyaluronic serum', 'Niacinamide', 'Moisturiser', 'SPF 50']);
  });
  it('a week of nights from the shelf: the actives rotate and no two active nights are side by side', () => {
    const nights = planNights({ start: '2026-11-09', days: 7, have: haveFrom(shelf) }).map((n) => n.night);
    expect(nights.filter((n) => n !== 'C').length).toBeLessThanOrEqual(3);
    for (let i = 1; i < nights.length; i++) expect(nights[i] !== 'C' && nights[i - 1] !== 'C').toBe(false);
  });
  it('her own edited routine is kept: new products slot in only while she has fewer than two serums', () => {
    const mine = [shelf[0], shelf[4], shelf[5], shelf[6]]; // cleanser, niacinamide, HA, moisturiser = two serums already
    const out = effective([...shelf, P('toner', 'Hydrating toner')], 'pm', { ids: mine.map((p) => p.id), removed: [] }).map((p) => p.name);
    expect(out).not.toContain('Hydrating toner');
  });
  it('suggest is stable: the same shelf in another order gives the same evening', () => {
    expect(suggest([...shelf].reverse(), 'pm').map((p) => p.name)).toEqual(suggest(shelf, 'pm').map((p) => p.name));
  });
});
