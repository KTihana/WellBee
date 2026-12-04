import { describe, expect, it } from 'vitest';
import data from './checkups.hr.json';

interface C { id: string; kind: string; name: { en: string; hr: string }; test: { en: string; hr: string }; ageMin: number; ageMax: number; remindEveryMonths: number | null; rule: { en: string; hr: string }; national: { verified?: string }; sources: { url: string }[] }
const ALL = (data as unknown as { checkups: C[] }).checkups;
const by = (id: string) => ALL.find((c) => c.id === id)!;

describe('Croatian check-up defaults', () => {
  it('every entry has EN + HR text and at least one source with a URL', () => {
    for (const c of ALL) { expect(c.name.hr && c.test.hr && c.rule.hr && c.rule.en, c.id).toBeTruthy(); expect(c.sources.length, c.id).toBeGreaterThan(0); for (const s of c.sources) expect(s.url, c.id).toMatch(/^https:\/\//); }
  });
  it('national programmes carry the ages verified on the official HZJZ pages (2026-11-12)', () => {
    expect([by('bl.screen.cervical').ageMin, by('bl.screen.cervical').ageMax, by('bl.screen.cervical').remindEveryMonths]).toEqual([25, 64, 36]);
    expect([by('bl.screen.breast').ageMin, by('bl.screen.breast').ageMax, by('bl.screen.breast').remindEveryMonths]).toEqual([49, 70, 24]);
    expect([by('bl.screen.colorectal').ageMin, by('bl.screen.colorectal').ageMax, by('bl.screen.colorectal').remindEveryMonths]).toEqual([50, 74, 24]);
    for (const id of ['bl.screen.cervical', 'bl.screen.breast', 'bl.screen.colorectal']) expect(by(id).national.verified, id).toMatch(/^verified 2026-11-12/);
  });
  it('routine checks start at the age the guideline says (glucose from 35)', () => { expect(by('bl.screen.glucose').ageMin).toBe(35); });
});
