import { describe, expect, it } from 'vitest';
import { isBlueLightActive } from './blueLight.ts';

const at = (h: number, m = 0) => new Date(2026, 11, 6, h, m, 0);

describe('isBlueLightActive', () => {
  it('returns false when disabled', () => {
    expect(isBlueLightActive({ on: false, start: '21:00', end: '07:00' }, at(22, 30))).toBe(false);
  });

  it('handles overnight window (21:00 -> 07:00)', () => {
    const pref = { on: true, start: '21:00', end: '07:00' };
    expect(isBlueLightActive(pref, at(20, 59))).toBe(false);
    expect(isBlueLightActive(pref, at(21, 0))).toBe(true);
    expect(isBlueLightActive(pref, at(23, 45))).toBe(true);
    expect(isBlueLightActive(pref, at(2, 15))).toBe(true);
    expect(isBlueLightActive(pref, at(6, 59))).toBe(true);
    expect(isBlueLightActive(pref, at(7, 0))).toBe(false);
    expect(isBlueLightActive(pref, at(14, 0))).toBe(false);
  });

  it('handles same-day window (19:00 -> 23:00)', () => {
    const pref = { on: true, start: '19:00', end: '23:00' };
    expect(isBlueLightActive(pref, at(18, 59))).toBe(false);
    expect(isBlueLightActive(pref, at(19, 0))).toBe(true);
    expect(isBlueLightActive(pref, at(22, 30))).toBe(true);
    expect(isBlueLightActive(pref, at(23, 0))).toBe(false);
  });
});
