import { describe, expect, it, vi } from 'vitest';
import { addDays } from './recurrence.ts';
import type { Tick } from './teeth.ts';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }); // i18n touches `document` at import
const { default: i18n } = await import('../i18n');
const { adherenceText, trackedDays, trackedSince, twiceADayText } = await import('./adherence.ts');
const { teethForReport } = await import('./teeth.ts');
const { teethSections } = await import('./teethReport.ts');
await import('../features/teeth/strings.ts');

const T = '2026-11-13';
const en = i18n.getFixedT('en') as never, hr = i18n.getFixedT('hr') as never;
const range = { from: addDays(T, -92), to: T }; // a 93-day report period

describe('days tracked', () => {
  it('starts at the first entry inside the period, never before', () => {
    expect(trackedSince(['2026-11-12', '2026-11-05', '2026-01-01'], range)).toBe('2026-11-05'); // the January entry is before the period
    expect(trackedSince(['2026-01-01'], range)).toBeUndefined();
    expect(trackedDays('2026-11-12', T)).toBe(2);
    expect(trackedDays(undefined, T)).toBe(0);
  });
});

describe('adherenceText', () => {
  it('tracking started mid-period: the denominator is the tracked days, with the start date', () => {
    expect(adherenceText(12, '2026-10-31', T, en, 'en')).toBe('12 of 14 days (since 31 Oct 2026)');
    expect(adherenceText(12, '2026-10-31', T, hr, 'hr')).toBe('12 od 14 dana (od 31. 10. 2026.)');
  });
  it('a full period (or every tracked day done) reads "every day since"', () => {
    expect(adherenceText(14, '2026-10-31', T, en, 'en')).toBe('every day since 31 Oct 2026');
    expect(adherenceText(14, '2026-10-31', T, hr, 'hr')).toBe('svaki dan od 31. 10. 2026.');
    expect(adherenceText(90, '2026-08-15', T, en, 'en')).toBe('90 of 91 days (since 15 Aug 2026)');
  });
  it('under 7 tracked days says how short the data is', () => {
    expect(adherenceText(1, T, T, en, 'en')).toBe('every day since 13 Nov 2026 (tracked for 1 day)');
    expect(adherenceText(3, '2026-11-10', T, en, 'en')).toBe('3 of 4 days (since 10 Nov 2026) (tracked for 4 days)');
    expect(adherenceText(2, '2026-11-12', T, hr, 'hr')).toBe('svaki dan od 12. 11. 2026. (praćeno 2 dana)');
    expect(adherenceText(1, T, T, hr, 'hr')).toBe('svaki dan od 13. 11. 2026. (praćeno 1 dan)');
  });
  it('no data: the line is left out', () => {
    expect(adherenceText(0, undefined, T, en, 'en')).toBeNull();
    expect(twiceADayText(0, undefined, T, en)).toBeNull();
  });
  it('twice a day uses the same tracked days', () => {
    expect(twiceADayText(10, '2026-10-31', T, en)).toBe('twice a day on 10 of 14 days');
    expect(twiceADayText(10, '2026-10-31', T, hr)).toBe('dvaput dnevno u 10 od 14 dana');
  });
});

describe('the teeth report counts only tracked days', () => {
  const tick = (i: number, step: Tick['step'], slot: Tick['slot']): Tick => ({ date: addDays(T, -i), at: `${addDays(T, -i)}T20:00:00Z`, step, slot });
  const text = (ticks: Tick[], lang: 'en' | 'hr') => {
    const rep = teethForReport(range, { ticks, checks: [], visits: [] });
    return teethSections(rep, i18n.getFixedT(lang) as never, lang).flatMap((b) => (b.t === 'kv' ? b.rows : [])).map((r) => r.join(': ')).join('\n');
  };
  it('93-day period, tracking began 14 days ago: "12 of 14", not "12 of 93"', () => {
    const ticks = Array.from({ length: 14 }, (_, i) => i).filter((i) => i !== 3 && i !== 9).flatMap((i) => [tick(i, 'brush', 'am'), tick(i, 'brush', 'pm')]);
    const en1 = text(ticks, 'en');
    expect(en1).toContain('Brushing: 12 of 14 days (since 31 Oct 2026); twice a day on 12 of 14 days');
    expect(en1).not.toContain('93');
    expect(text(ticks, 'hr')).toContain('Pranje zubi: 12 od 14 dana (od 31. 10. 2026.); dvaput dnevno u 12 od 14 dana');
  });
  it('flossing that started later has its own start, and a step never ticked has no line', () => {
    const ticks = [...Array.from({ length: 30 }, (_, i) => tick(i, 'brush', 'pm')), tick(0, 'interdental', 'pm'), tick(1, 'interdental', 'pm')];
    const out = text(ticks, 'en');
    expect(out).toContain('Between the teeth: every day since 12 Nov 2026 (tracked for 2 days)');
    expect(out).not.toContain('Tongue');
    expect(out).toContain('Brushing: every day since 15 Oct 2026');
  });
  it('no data in the period: no adherence rows', () => {
    expect(text([tick(200, 'brush', 'am')], 'en')).toBe('');
  });
});
