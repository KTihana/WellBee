import { describe, expect, it } from 'vitest';
import { afterCutoff, isCaffeinated, needsHeadsUp } from './caffeine.ts';

describe('caffeine heads-up', () => {
  it('after the cutoff = 0-12 h past it', () => {
    expect(afterCutoff('15:01', '15:00')).toBe(true);
    expect(afterCutoff('15:00', '15:00')).toBe(false);
    expect(afterCutoff('14:59', '15:00')).toBe(false);
    expect(afterCutoff('23:30', '15:00')).toBe(true);
    expect(afterCutoff('02:00', '15:00')).toBe(true);
    expect(afterCutoff('08:00', '15:00')).toBe(false);
    expect(afterCutoff(undefined, '15:00')).toBe(false);
    expect(afterCutoff('16:00', undefined)).toBe(false);
  });
  it('a nutrient snapshot decides first, the name list only when caffeine is unknown', () => {
    expect(isCaffeinated({ name: 'Coffee', nutrients: { caffeine: 40 } })).toBe(true);
    expect(isCaffeinated({ name: 'Coffee, decaf', nutrients: { caffeine: 0 } })).toBe(false);
    expect(isCaffeinated({ name: 'Espresso', nutrients: { caffeine: null } })).toBe(true);
    expect(isCaffeinated({ name: 'Matcha latte' })).toBe(true);
    expect(isCaffeinated({ name: 'Energy drink' })).toBe(true);
    expect(isCaffeinated({ name: 'Decaf coffee' })).toBe(false);
    expect(isCaffeinated({ name: 'Apple', nutrients: { caffeine: null } })).toBe(false);
  });
  it('only today, only after the cutoff, only caffeinated', () => {
    const coffee = { date: '2026-11-09', time: '16:10', name: 'Coffee', nutrients: { caffeine: 40 } };
    expect(needsHeadsUp([coffee], '2026-11-09', '15:00')).toBe(true);
    expect(needsHeadsUp([{ ...coffee, time: '10:00' }], '2026-11-09', '15:00')).toBe(false);
    expect(needsHeadsUp([{ ...coffee, date: '2026-11-08' }], '2026-11-09', '15:00')).toBe(false);
    expect(needsHeadsUp([{ ...coffee, name: 'Apple', nutrients: { caffeine: null } }], '2026-11-09', '15:00')).toBe(false);
  });
});
