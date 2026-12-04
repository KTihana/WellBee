import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import { azelaicTonight, forLevel, levelFrom } from './level.ts';
import { haveFrom, planNights } from './plan.ts';
import { buildRoutine } from './routine.ts';
import { findClashes } from './clash.ts';

const P = (type: SkinProduct['type'], name: string, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '2026-01-01', updatedAt: '', name, type, info: { ingredients: [] }, ...extra });
const shelf = [P('cleanser', 'Cleanser'), P('retinoid', 'Retinol'), P('aha', 'AHA'), P('azelaic', 'Azelaic'), P('niacinamide', 'Niac'), P('moisturiser', 'Moist'), P('spf', 'SPF')];
const MON = '2026-11-09';
const week = (extra: Partial<Parameters<typeof planNights>[0]> = {}, products = shelf) => planNights({ start: MON, days: 7, have: haveFrom(products), level: 'experienced', ...extra }).map((n) => n.night);
const names = (when: 'am' | 'pm', night: 'R' | 'A' | 'G' | 'C', level: 'standard' | 'experienced', also?: Set<string>, saved?: { ids: string[]; removed: string[] }) =>
  buildRoutine({ when, night, products: forLevel(shelf, level), also, saved }).map((s) => s.product?.name ?? s.key);

describe('skin tolerance level', () => {
  it('Experienced week: retinoid Mon Tue Thu Fri Sat, exfoliant Wed, recovery Sun', () => {
    expect(week()).toEqual(['R', 'R', 'G', 'R', 'R', 'R', 'C']);
  });
  it('the exfoliant is never on a retinoid night; the facial scrub counts as the exfoliant', () => {
    const w = week({}, [P('retinoid', 'Retinol'), P('scrub', 'Scrub')]);
    expect(w).toEqual(['R', 'R', 'G', 'R', 'R', 'R', 'C']);
  });
  it('azelaic is in the morning (after serums, before moisturiser and SPF) and not in the evening', () => {
    expect(names('am', 'C', 'experienced')).toEqual(['Cleanser', 'Niac', 'Azelaic', 'Moist', 'SPF']);
    for (const n of ['R', 'G', 'C'] as const) expect(names('pm', n, 'experienced')).not.toContain('Azelaic');
    expect(names('am', 'C', 'standard')).not.toContain('Azelaic'); // Standard unchanged
  });
  it('no azelaic product: the morning is as before', () => {
    const s = shelf.filter((p) => p.type !== 'azelaic');
    expect(buildRoutine({ when: 'am', night: 'C', products: forLevel(s, 'experienced') }).map((x) => x.key)).toEqual(buildRoutine({ when: 'am', night: 'C', products: s }).map((x) => x.key));
    expect(week({}, s)).toEqual(['R', 'R', 'G', 'R', 'R', 'R', 'C']);
  });
  it('pregnancy keeps the retinoid out whatever the level', () => {
    expect(week({ pregnancy: 'pregnant' })).toEqual(['C', 'C', 'G', 'C', 'C', 'C', 'C']);
  });
  it('azelaic and a retinoid may share an evening she set herself (cap 2, only that pair)', () => {
    const mine = { ids: ['p-Cleanser', 'p-Niac', 'p-Azelaic', 'p-Retinol', 'p-Moist'], removed: [] }; // her saved evening (the day edit put azelaic in it)
    const also = azelaicTonight('experienced', { 'p-Azelaic': [1] }, shelf, 1);
    expect(names('pm', 'R', 'experienced', also, mine)).toEqual(['Cleanser', 'Niac', 'Azelaic', 'Retinol', 'Moist']);
    expect(names('pm', 'G', 'experienced', also, mine).filter((n) => n === 'AHA' || n === 'Retinol')).toEqual(['AHA']); // never a second strong active automatically
    expect(azelaicTonight('standard', { 'p-Azelaic': [1] }, shelf, 1).size).toBe(0);
    expect(findClashes([shelf[1], shelf[3]], 'off', true)).toEqual([]);
  });
  it('overrides survive a level change: swaps and her own days still apply', () => {
    const swaps = { '2026-11-10': 'C' as const };
    expect(week({ swaps })[1]).toBe('C');
    expect(planNights({ start: MON, days: 7, have: haveFrom(shelf), level: 'experienced', custom: { R: [2, 5] } }).map((n) => n.night)).toEqual(['C', 'R', 'G', 'C', 'R', 'C', 'C']);
  });
  it('Standard is the old rotation, and switching back restores it', () => {
    const std = planNights({ start: MON, days: 7, have: haveFrom(shelf) }).map((n) => n.night);
    expect(planNights({ start: MON, days: 7, have: haveFrom(shelf), level: 'standard' }).map((n) => n.night)).toEqual(std);
    expect(std.filter((n) => n !== 'C').length).toBeLessThanOrEqual(3);
  });
  it('the level is a record, absent = standard; the stored product is never changed', () => {
    expect(levelFrom([])).toBe('standard');
    expect(levelFrom([{ kind: 'level', level: 'experienced' }])).toBe('experienced');
    const az = P('azelaic', 'A2'); forLevel([az], 'experienced'); expect(az.use).toBeUndefined();
  });
});
