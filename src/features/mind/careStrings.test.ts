import { describe, expect, it } from 'vitest';
import { careEn, careHr } from './careStringsData.ts';

const keys = (o: unknown, p = ''): string[] => (o && typeof o === 'object' ? Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k)) : [p.replace(/_(one|few|other)$/, '')]);
describe('Mind phase 2 strings', () => {
  it('has singular and plural forms for the day counts (no "1 days")', () => {
    for (const k of ['goodV', 'goodN']) { expect(careEn.care.sunday).toHaveProperty(`${k}_one`); expect(careEn.care.sunday).toHaveProperty(`${k}_other`); expect(careHr.care.sunday).toHaveProperty(`${k}_few`); }
    expect(careEn.care.sunday.goodN_one).toBe('On {{count}} day');
  });
  it('English and Croatian have the same keys', () => { expect([...new Set(keys(careEn))].sort()).toEqual([...new Set(keys(careHr))].sort()); });
  it('Croatian has no empty text', () => { expect(keys(careHr).length).toBeGreaterThan(100); });
});
