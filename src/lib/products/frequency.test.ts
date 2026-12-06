import { describe, expect, it } from 'vitest';
import { cooldownDaysFor, isCoolingDown, parseTimesPerWeek } from './frequency.ts';

describe('product usage frequency & cooldown', () => {
  it('parses EN and HR weekly frequencies', () => {
    expect(parseTimesPerWeek('Use 2 times a week in the evening')).toBe(2);
    expect(parseTimesPerWeek('Koristiti 2 puta tjedno na mokru kosu')).toBe(2);
    expect(parseTimesPerWeek('Once a week')).toBe(1);
    expect(parseTimesPerWeek('Jednom tjedno')).toBe(1);
    expect(parseTimesPerWeek('Every 3 days')).toBe(2.3);
    expect(parseTimesPerWeek('Use daily')).toBeNull();
  });

  it('hides a 2x/week product for the next 2 days after use and shows it again on day +3', () => {
    const prod = { id: 'p1', info: { directions: 'Use 2 times a week' } };
    const ticks = { '2026-12-06:pm': ['p1'] };
    expect(cooldownDaysFor(2)).toBe(3);
    // On the day it was used, stays visible as checked
    expect(isCoolingDown(prod, ticks, '2026-12-06')).toBe(false);
    // Next two days -> hidden (cooling down)
    expect(isCoolingDown(prod, ticks, '2026-12-07')).toBe(true);
    expect(isCoolingDown(prod, ticks, '2026-12-08')).toBe(true);
    // Day +3 -> due again!
    expect(isCoolingDown(prod, ticks, '2026-12-09')).toBe(false);
  });
});
