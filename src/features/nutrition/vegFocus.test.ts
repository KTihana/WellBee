import { describe, expect, it } from 'vitest';
import { FIXED_TARGETS } from './targets.ts';
import { applyVegTargets, focusOrder, isVegetarian } from './vegFocus.ts';

describe('vegetarian focus', () => {
  it('raises zinc by 50 % and adds ALA for vegetarians', () => {
    const t = applyVegTargets(FIXED_TARGETS, {}, 'vegetarian');
    expect(t.zn!.amount).toBe(16.5);
    expect(t.ala!.amount).toBe(1.1);
    expect(t.fe!.amount).toBe(16);
  });
  it('leaves everyone else alone', () => {
    expect(applyVegTargets(FIXED_TARGETS, {}, 'omnivore')).toBe(FIXED_TARGETS);
    expect(applyVegTargets(FIXED_TARGETS, {}, 'pescatarian')).toBe(FIXED_TARGETS);
    expect(isVegetarian('lacto-ovo')).toBe(true);
  });
  it('keeps a DNA zinc target', () => {
    const dna = { zn: { targetKey: 'x', baseline: 11, amount: 13, traces: [] } };
    expect(applyVegTargets({ ...FIXED_TARGETS, zn: { amount: 13, kind: 'min', baselineId: 'x' } }, dna, 'vegetarian').zn!.amount).toBe(13);
  });
  it('puts the five focus nutrients first, in order', () => {
    const { focus, rest } = focusOrder(['fibre', 'ca', 'fe', 'zn', 'b12', 'mg'], true);
    expect(focus).toEqual(['fe', 'b12', 'zn', 'ala', 'ca']);
    expect(rest).toEqual(['fibre', 'mg']);
    expect(focusOrder(['fe', 'mg'], false)).toEqual({ focus: [], rest: ['fe', 'mg'] });
  });
});
