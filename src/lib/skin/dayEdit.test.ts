import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import { applyDay, daysWith, daysWithout, emptyDay, hasDayEdits, normalizeDays } from './dayEdit.ts';
import { buildRoutine } from './routine.ts';

const P = (type: SkinProduct['type'], name: string, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '2026-01-01', updatedAt: '', name, type, ...extra });
const shelf = [P('cleanser', 'Cleanser'), P('niacinamide', 'Niac'), P('moisturiser', 'Cream'), P('oil', 'Oil'), P('toner', 'Toner'), P('retinoid', 'Retinol')];
const base = () => buildRoutine({ when: 'pm', night: 'C', products: shelf });
const names = (l: ReturnType<typeof base>) => l.map((s) => s.product?.name ?? s.key);

describe('day edits never change the base routine', () => {
  it('no override: the same steps', () => { expect(names(applyDay(base(), undefined, shelf, 'pm'))).toEqual(names(base())); });
  it('adds a shelf product for that day only, in layering order, once', () => {
    const ov = emptyDay(); ov.added.pm = ['p-Retinol', 'p-Retinol', 'p-missing'];
    const out = names(applyDay(base(), ov, shelf, 'pm'));
    expect(out.filter((n) => n === 'Retinol')).toHaveLength(1);
    expect(out.indexOf('Retinol')).toBeLessThan(out.indexOf('Cream'));
    expect(names(base())).not.toContain('Retinol'); // the base list is untouched
    expect(names(applyDay(base(), ov, shelf, 'am'))).toEqual(names(base())); // other routine untouched
  });
  it('follows her order for the day, ids not in the order keep their places', () => {
    const b = base(); const ids = b.map((s) => s.product?.id ?? s.key);
    const ov = emptyDay(); ov.order.pm = [ids[ids.length - 1], ids[0]];
    const out = applyDay(b, ov, shelf, 'pm').map((s) => s.product?.id ?? s.key);
    expect(out[0]).toBe(ids[ids.length - 1]); expect(out[out.length - 1]).toBe(ids[0]); expect(out.slice(1, -1)).toEqual(ids.slice(1, -1));
  });
  it('knows when a day has edits', () => { expect(hasDayEdits(undefined)).toBe(false); expect(hasDayEdits(emptyDay())).toBe(false); const o = emptyDay(); o.added.am = ['x']; expect(hasDayEdits(o)).toBe(true); });
});
describe('only this day vs every weekday', () => {
  it('"every Tuesday" takes Tuesday out of a step that ran every day, or out of its own days', () => {
    expect(daysWithout(undefined, 2)).toEqual([1, 3, 4, 5, 6, 7]);
    expect(daysWithout([2, 6], 2)).toEqual([6]);
    expect(normalizeDays(daysWithout([2], 2))).toBeUndefined();
  });
  it('"every Tuesday" adds Tuesday to a step that only runs on some days', () => {
    expect(daysWith([6], 2)).toEqual([2, 6]);
    expect(daysWith(undefined, 2)).toEqual([2]);
    expect(normalizeDays([1, 2, 3, 4, 5, 6, 7])).toBeUndefined();
  });
});
