import { describe, expect, it } from 'vitest';
import { inSeason, SEASONAL, SEASONAL_SOURCES } from './seasonal.ts';

describe('seasonal produce (Croatia)', () => {
  it('has valid months, EN + HR names, unique ids and a known basis', () => {
    expect(new Set(SEASONAL.map((s) => s.id)).size).toBe(SEASONAL.length);
    const bases = new Set(SEASONAL_SOURCES.map((s) => s.id).concat('general'));
    for (const s of SEASONAL) { expect(s.name.en && s.name.hr, s.id).toBeTruthy(); expect(s.months.every((m) => m >= 1 && m <= 12), s.id).toBe(true); expect(bases.has(s.basis), s.id).toBe(true); }
  });
  it('sources are real links', () => { for (const s of SEASONAL_SOURCES) expect(s.url).toMatch(/^https:\/\//); });
  it('every month has at least 8 things in season, with fruit or vegetables named for it', () => {
    for (let m = 1; m <= 12; m++) expect(inSeason(m).length, `month ${m}`).toBeGreaterThanOrEqual(8);
    expect(inSeason(7).map((s) => s.id)).toEqual(expect.arrayContaining(['rajcica', 'breskve']));
    expect(inSeason(1).map((s) => s.id)).toEqual(expect.arrayContaining(['kupus', 'naranca']));
  });
  it('items that peak now (few months in season) come before staples', () => {
    const july = inSeason(7); const i = july.findIndex((s) => s.id === 'marelice'); const j = july.findIndex((s) => s.id === 'krumpir');
    expect(i).toBeGreaterThanOrEqual(0); expect(i).toBeLessThan(j);
  });
});
