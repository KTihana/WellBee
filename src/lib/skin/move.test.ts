import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import { moveStep, placeAt, reorderVisible } from './move.ts';
import { buildRoutine } from './routine.ts';
import { eligible, effective, forNight, savedFrom } from './suggest.ts';

const P = (type: SkinProduct['type'], name: string = type, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '', updatedAt: '', name, type, ...extra });

describe('drag a step between Morning and Evening', () => {
  const cl = P('cleanser'), mo = P('moisturiser'), spf = P('spf'), ret = P('retinoid');
  const lists = { am: [cl, mo, spf], pm: [cl, ret, mo] };
  it('writes the Use of the target time of day and lands at the drop position', () => {
    const r = moveStep(lists, spf.id, 'am', 'pm', 1)!;
    expect(r.use).toBe('pm');
    expect(r.lists.am.map((p) => p.name)).toEqual(['cleanser', 'moisturiser']);
    expect(r.lists.pm.map((p) => p.name)).toEqual(['cleanser', 'spf', 'retinoid', 'moisturiser']);
    expect(r.lists.pm[1].use).toBe('pm');
  });
  it('inside one list it only reorders and leaves Use alone', () => {
    const r = moveStep(lists, mo.id, 'am', 'am', 0)!;
    expect(r.use).toBeUndefined();
    expect(r.lists.am.map((p) => p.name)).toEqual(['moisturiser', 'cleanser', 'spf']);
  });
  it('a retinoid dragged to Morning is allowed: the routine logic follows the Use', () => {
    const r = moveStep(lists, ret.id, 'pm', 'am', 1)!;
    const moved = r.lists.am.find((p) => p.id === ret.id)!;
    expect(moved.use).toBe('am');
    expect(eligible(moved, 'am')).toBe(true);
    expect(eligible(moved, 'pm')).toBe(false);
    const saved = savedFrom(r.lists.am, undefined, [cl, mo, spf, moved], 'am');
    expect(effective([cl, mo, spf, moved], 'am', saved).map((p) => p.name)).toEqual(['cleanser', 'retinoid', 'moisturiser', 'spf']);
    expect(forNight(r.lists.am, 'C', 'am').map((p) => p.name)).toContain('retinoid'); // not filtered out of the morning
    const steps = buildRoutine({ when: 'am', night: 'C', products: [cl, mo, spf, moved], saved });
    expect(steps.some((s) => s.product?.id === ret.id)).toBe(true);
  });
  it('an unknown step moves nothing', () => { expect(moveStep(lists, 'nope', 'am', 'pm', 0)).toBeNull(); });
});

describe('explicit Use wins over the type default', () => {
  it('SPF set to evening is an evening product; unset keeps the default', () => {
    expect(eligible(P('spf'), 'pm')).toBe(false);
    expect(eligible(P('spf', 'x', { use: 'pm' }), 'pm')).toBe(true);
    expect(eligible(P('spf', 'x', { use: 'pm' }), 'am')).toBe(false);
    expect(eligible(P('retinoid'), 'am')).toBe(false);
  });
});

describe('order helpers', () => {
  it('placeAt counts without the moved step', () => { expect(placeAt([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { id: 'a' }, 2).map((x) => x.id)).toEqual(['b', 'c', 'a']); });
  it('reorderVisible keeps hidden steps in place', () => {
    const full = [{ id: 'cl' }, { id: 'ret' }, { id: 'mo' }, { id: 'oil' }];
    expect(reorderVisible(full, ['cl', 'mo', 'oil'], ['oil', 'cl', 'mo']).map((x) => x.id)).toEqual(['oil', 'ret', 'cl', 'mo']);
  });
});

describe('drop position among rows with Missing steps', () => {
  it('counts only the products above the drop row', async () => {
    const { productIndex } = await import('./move.ts');
    const rows = [{}, { id: 'a' }, { id: 'b' }, {}, { id: 'c' }];
    expect(productIndex(rows, 3)).toBe(2);
    expect(productIndex(rows, 5)).toBe(3);
    expect(productIndex(rows, 5, 'a')).toBe(2);
    expect(productIndex(rows, 0)).toBe(0);
  });
});
