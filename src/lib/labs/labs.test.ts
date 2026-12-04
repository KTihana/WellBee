import { describe, expect, it } from 'vitest';
import { LAB_TESTS, flagOf, labTest, parseValue, rangeParts, seriesFor, trendOf } from './tests.ts';
import { CHECKUP_KINDS, addMonthsKey, kindsFromData, suggestable, ageOn, dueState, markDone, nextDueFor } from '../checkups.ts';

describe('lab tests', () => {
  it('has unique ids and a sourced, ordered range for every test', () => {
    expect(new Set(LAB_TESTS.map((t) => t.id)).size).toBe(LAB_TESTS.length);
    for (const t of LAB_TESTS) {
      expect(t.low !== undefined || t.high !== undefined, t.id).toBe(true);
      if (t.low !== undefined && t.high !== undefined) expect(t.low).toBeLessThan(t.high);
      expect(t.sourceUrl).toMatch(/^https:\/\/(medlineplus\.gov|ods\.od\.nih\.gov)\//);
    }
  });
  it('flags against the usual range (edges are normal)', () => {
    const f = labTest('ferritin')!;
    expect(flagOf(f, 11.9)).toBe('low'); expect(flagOf(f, 12)).toBe('normal'); expect(flagOf(f, 150)).toBe('normal'); expect(flagOf(f, 151)).toBe('high');
    expect(flagOf(labTest('hba1c')!, 5.7)).toBe('high'); expect(flagOf(labTest('hdl')!, 0.9)).toBe('low');
  });
  it('describes the range', () => {
    expect(rangeParts(labTest('ferritin')!)).toEqual({ kind: 'between', low: '12', high: '150' });
    expect(rangeParts(labTest('hba1c')!)).toEqual({ kind: 'under', high: '5.6' });
    expect(rangeParts(labTest('hdl')!)).toEqual({ kind: 'atLeast', low: '1.0' });
  });
  it('parses typed values with a comma', () => {
    expect(parseValue('5,4')).toBe(5.4); expect(parseValue(' 12 ')).toBe(12); expect(parseValue('')).toBeNull(); expect(parseValue('abc')).toBeNull(); expect(parseValue('-1')).toBeNull();
  });
  it('builds a series oldest first and a trend', () => {
    const r = (id: string, date: string, v: number) => ({ id, date, createdAt: `${date}T10:00`, results: [{ analyte: 'ferritin', value: v, unit: 'µg/L' }, { analyte: 'tsh', value: 1, unit: 'mIU/L' }] });
    const s = seriesFor([r('b', '2026-05-01', 30), r('a', '2026-01-01', 20)], 'ferritin');
    expect(s.map((p) => p.value)).toEqual([20, 30]);
    expect(trendOf(s, 0)).toBe('up'); expect(trendOf(s.slice(1), 0)).toBeNull();
    expect(trendOf([{ value: 5.41 }, { value: 5.4 }], 1)).toBe('same');
  });
});

describe('check-ups', () => {
  it('feeds the list from the sourced data file', () => {
    const keys = CHECKUP_KINDS.map((k) => k.key);
    expect(keys).toEqual(expect.arrayContaining(['bl.screen.cervical', 'bl.screen.breast', 'bl.screen.colorectal', 'dentist', 'eye']));
    const breast = CHECKUP_KINDS.find((k) => k.key === 'bl.screen.breast')!;
    expect(breast).toMatchObject({ months: 24, ageMin: 49, ageMax: 70, en: 'Breast cancer screening' });
    expect(breast.sources?.[0].url).toMatch(/^https:/);
    expect(keys).not.toContain('bl.screen.preconception');
  });
  it('suggests by age, skipping diet-only and trying-only checks', () => {
    const by = (key: string) => CHECKUP_KINDS.find((k) => k.key === key)!;
    expect(suggestable(by('bl.screen.breast'), 40)).toBe(false); expect(suggestable(by('bl.screen.breast'), 55)).toBe(true); expect(suggestable(by('bl.screen.breast'))).toBe(true);
    expect(suggestable(by('bl.screen.cervical'), 30)).toBe(true); expect(suggestable(by('bl.screen.colorectal'), 49)).toBe(false);
    expect(CHECKUP_KINDS.some((k) => k.key === 'bl.screen.ferritin-b12' && suggestable(k, 30))).toBe(false);
    expect(ageOn('1990-11-13', '2026-11-12')).toBe(35); expect(ageOn('1990-11-12', '2026-11-12')).toBe(36);
  });
  it('ignores a bad data file', () => { expect(kindsFromData({})).toEqual([]); expect(kindsFromData({ checkups: [{ id: 'x' }] })).toEqual([]); });
  it('adds months with the day clamped', () => {
    expect(addMonthsKey('2026-01-31', 1)).toBe('2026-02-28'); expect(addMonthsKey('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsKey('2026-11-12', 12)).toBe('2027-11-12'); expect(addMonthsKey('2026-11-12', 6)).toBe('2027-05-12'); expect(addMonthsKey('2026-12-15', 1)).toBe('2027-01-15');
  });
  it('next due = last + interval, or today when never done', () => {
    expect(nextDueFor({ lastDate: '2026-03-10', everyMonths: 6 }, '2026-11-12')).toBe('2026-09-10');
    expect(nextDueFor({ everyMonths: 6 }, '2026-11-12')).toBe('2026-11-12');
  });
  it('due state: now, soon, later', () => {
    expect(dueState('2026-11-01', '2026-11-12')).toEqual({ kind: 'now' });
    expect(dueState('2026-12-01', '2026-11-12')).toEqual({ kind: 'soon', days: 19 });
    expect(dueState('2027-03-01', '2026-11-12')).toMatchObject({ kind: 'later' });
  });
  it('Done today moves last and next', () => { expect(markDone({ everyMonths: 24 }, '2026-11-12')).toEqual({ lastDate: '2026-11-12', nextDue: '2028-11-12' }); });
});
