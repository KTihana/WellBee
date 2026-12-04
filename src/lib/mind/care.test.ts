import { describe, expect, it } from 'vitest';
import { buildModel } from '../cycle.ts';
import type { CalmEntry, MoodEntry } from '../db/entities.ts';
import type { MindRec } from '../db/mind-entities.ts';
import { burnBand, burnDue, burnNeedsSupport, cleanLines, dayPartOf, hardSummary, helpTally, isLuteal, latestOn, mindForReport, phasePattern, showSunday, summaryWeek, weekSummary, whatHelps } from './care.ts';

let n = 0;
const rec = (o: Partial<MindRec> & Pick<MindRec, 'kind' | 'date'>): MindRec => ({ id: `r${++n}`, createdAt: `${o.date}T${o.time ?? '10:00'}:00Z`, updatedAt: `${o.date}T10:00:00Z`, ...o } as MindRec);
const mood = (date: string, m: string): MoodEntry => ({ id: `m${++n}`, createdAt: `${date}T09:00:00Z`, updatedAt: `${date}T09:00:00Z`, date, mood: m, colour: '#000', tags: [] } as MoodEntry);

describe('latest of the day', () => {
  it('shows the latest tap, keeps the older rows', () => {
    const l = [rec({ kind: 'energy', date: '2026-11-13', time: '09:00', level: 2 }), rec({ kind: 'energy', date: '2026-11-13', time: '15:00', level: 4 }), rec({ kind: 'energy', date: '2026-11-12', level: 1, deletedAt: 'x' })];
    expect(latestOn(l, 'energy', '2026-11-13')?.level).toBe(4);
    expect(latestOn(l, 'energy', '2026-11-12')).toBeUndefined();
    expect(l).toHaveLength(3);
  });
});

describe('cycle mood by phase', () => {
  const model = buildModel([{ start: '2026-10-01', end: '2026-10-05' }, { start: '2026-10-29', end: '2026-11-02' }], '2026-11-24');
  it('knows the luteal days', () => { expect(isLuteal(model, '2026-11-20')).toBe(true); expect(isLuteal(model, '2026-11-04')).toBe(false); });
  it('needs three days per phase and counts the chips', () => {
    const mind = ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21'].map((d, i) => rec({ kind: 'pms', date: d, symptoms: i < 3 ? ['irritable'] : [] }));
    const moods = ['2026-11-18', '2026-11-19', '2026-11-20'].map((d) => mood(d, 'low'));
    const rows = phasePattern(mind, moods, model);
    expect(rows.map((r) => r.phase)).toEqual(['luteal']);
    expect(rows[0].checkDays).toBe(4); expect(rows[0].symptoms).toEqual([{ key: 'irritable', days: 3 }]); expect(rows[0].mood).toBe(2);
    expect(phasePattern(mind.slice(0, 2), moods.slice(0, 2), model)).toEqual([]);
  });
  it('report data: only phases with checks', () => {
    const mind = ['2026-11-18', '2026-11-19', '2026-11-20'].map((d) => rec({ kind: 'pms', date: d, symptoms: ['swings'] }));
    const d = mindForReport(mind, [], model, { from: '2026-11-01', to: '2026-11-24' });
    expect(d.pms).toHaveLength(1); expect(d.pmsDays).toBe(3); expect(d.hard.n).toBe(0);
  });
});

describe('hard moments', () => {
  it('day parts', () => { expect(dayPartOf('08:10')).toBe('morning'); expect(dayPartOf('14:00')).toBe('afternoon'); expect(dayPartOf('21:59')).toBe('evening'); expect(dayPartOf('23:00')).toBe('night'); expect(dayPartOf(undefined)).toBeUndefined(); });
  it('shows triggers and time only from three moments on', () => {
    const r = { from: '2026-10-01', to: '2026-11-13' };
    const two = [rec({ kind: 'hard', date: '2026-11-01', time: '20:00', triggers: ['work'] }), rec({ kind: 'hard', date: '2026-11-02', time: '20:30', triggers: ['work'] })];
    expect(hardSummary(two, r)).toMatchObject({ n: 2, triggers: [] });
    const three = [...two, rec({ kind: 'hard', date: '2026-11-03', time: '21:00', intensity: 3, triggers: ['work', 'tired'] })];
    const s = hardSummary(three, r);
    expect(s.triggers).toEqual([{ key: 'work', n: 3 }]); expect(s.part).toBe('evening'); expect(s.strong).toBe(1);
  });
});

describe('what helps me', () => {
  const calm = (kind: CalmEntry['kind'], helped: boolean | undefined, date = '2026-11-10'): CalmEntry => ({ id: `c${++n}`, createdAt: date, updatedAt: date, date, kind, durationSec: 60, ...(helped == null ? {} : { helped }) } as CalmEntry);
  it('needs two answers and more than half helped, a bit counts half', () => {
    const mind = [rec({ kind: 'helped', date: '2026-11-10', what: 'vent', answer: 'yes' }), rec({ kind: 'helped', date: '2026-11-11', what: 'vent', answer: 'bit' }), rec({ kind: 'helped', date: '2026-11-11', what: 'cold', answer: 'yes' }), rec({ kind: 'helped', date: '2026-11-12', what: 'meditation', answer: 'no' }), rec({ kind: 'helped', date: '2026-11-13', what: 'meditation', answer: 'no' })];
    const top = whatHelps(helpTally(mind, [calm('breathing', true), calm('breathing', true), calm('grounding', undefined)]));
    expect(top.map((t) => t.what)).toEqual(['calm:breathing', 'vent']);
  });
});

describe('good things and the monthly check', () => {
  it('keeps up to three non-empty lines', () => { expect(cleanLines([' a ', '', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']); });
  it('bands and the support line; due after 30 days', () => {
    expect(burnBand([0, 0, 1, 0, 0, 0])).toBe('light'); expect(burnBand([2, 2, 2, 2, 2, 2])).toBe('some'); expect(burnBand([3, 3, 3, 3, 3, 3])).toBe('heavy'); expect(burnBand([4, 4, 4, 4, 4, 4])).toBe('veryHeavy');
    expect(burnNeedsSupport([4, 4, 4, 4, 3, 4])).toBe(true); expect(burnNeedsSupport([3, 3, 3, 3, 3, 3])).toBe(false);
    const l = [rec({ kind: 'burnout', date: '2026-10-14', answers: [1, 1, 1, 1, 1, 1] })];
    expect(burnDue(l, '2026-11-12')).toBe(false); expect(burnDue(l, '2026-11-13')).toBe(true); expect(burnDue([], '2026-11-13')).toBe(true);
  });
});

describe('Sunday summary', () => {
  it('shows on Sunday and Monday; Monday summarises the week that ended', () => {
    expect(showSunday('2026-11-15')).toBe(true); expect(showSunday('2026-11-16')).toBe(true); expect(showSunday('2026-11-14')).toBe(false);
    expect(summaryWeek('2026-11-15')).toEqual({ from: '2026-11-09', to: '2026-11-15' });
    expect(summaryWeek('2026-11-16')).toEqual({ from: '2026-11-09', to: '2026-11-15' });
    expect(summaryWeek('2026-11-12')).toEqual({ from: '2026-11-09', to: '2026-11-12' });
  });
  it('counts what was logged, social days, energy in words, and is empty for an empty week', () => {
    const r = { from: '2026-11-09', to: '2026-11-15' };
    const mind = [rec({ kind: 'social', date: '2026-11-10', social: 'lot' }), rec({ kind: 'social', date: '2026-11-11', social: 'none' }), rec({ kind: 'energy', date: '2026-11-10', level: 4 }), rec({ kind: 'good', date: '2026-11-12', lines: ['Sun'] }), rec({ kind: 'helped', date: '2026-11-12', what: 'vent', answer: 'yes' }), rec({ kind: 'hard', date: '2026-11-13' })];
    const w = weekSummary({ mind, mood: [], calm: [], practice: [{ id: 'p', kind: 'meditation', date: '2026-11-10', seconds: 600, createdAt: '', updatedAt: '' } as never], vent: [] }, r);
    expect(w).toMatchObject({ any: true, meditation: 1, hard: 1, socialDays: 1, socialAnswered: 2, energy: 'good', goodDays: 1, goodLine: 'Sun' });
    expect(w.helps.map((h) => h.what)).toEqual(['vent']);
    expect(weekSummary({ mind: [], mood: [], calm: [], practice: [], vent: [] }, r).any).toBe(false);
  });
});

import { mindSections } from '../mindReport.ts';
describe('report sections', () => {
  const t = (k: string, o?: Record<string, unknown>) => `${k}${o ? JSON.stringify(o) : ''}`;
  it('cycle mood, hard moments and good things only when there is data', () => {
    expect(mindSections({ pms: [], pmsDays: 0, focusDays: 0, hard: { n: 0, days: 0, triggers: [], strong: 0 }, goodLines: [] }, t, 'en')).toEqual([]);
    const s = mindSections({ pms: [{ phase: 'luteal', moodDays: 0, focusDays: 0, checkDays: 4, symptoms: [{ key: 'irritable', days: 3 }] }], pmsDays: 4, focusDays: 0, hard: { n: 3, days: 3, triggers: [{ key: 'work', n: 2 }], strong: 1 }, goodLines: [{ date: '2026-11-10', lines: ['Sun'] }] }, t, 'en');
    expect(s.map((x) => x.id)).toEqual(['mindCycle', 'mindHard', 'mindGood']);
  });
});

import { helpLevel } from './care.ts';
describe('help words', () => {
  it('usually from three in four, otherwise sometimes', () => {
    expect(helpLevel({ what: 'vent', yes: 3, bit: 0, no: 1, n: 4 })).toBe('usually');
    expect(helpLevel({ what: 'vent', yes: 2, bit: 0, no: 1, n: 3 })).toBe('sometimes');
  });
});

import { FOCUS_SCALE, focusKey } from './care.ts';
describe('focus', () => {
  const model = buildModel([{ start: '2026-10-01', end: '2026-10-05' }, { start: '2026-10-29', end: '2026-11-02' }], '2026-11-24');
  it('uses the same five faces as mood, 5 first', () => { expect(FOCUS_SCALE.map((f) => f.face)).toEqual(['great', 'good', 'okay', 'low', 'rough']); expect(focusKey(1)).toBe('scattered'); expect(focusKey(4.6)).toBe('sharp'); });
  it('latest tap of the day wins, older rows stay', () => {
    const l = [rec({ kind: 'focus', date: '2026-11-13', time: '09:00', level: 2 }), rec({ kind: 'focus', date: '2026-11-13', time: '15:00', level: 4 })];
    expect(latestOn(l, 'focus', '2026-11-13')?.level).toBe(4); expect(l).toHaveLength(2);
  });
  it('shows focus by cycle phase from three days, and in the week summary and the report', () => {
    const f = ['2026-11-18', '2026-11-19', '2026-11-20'].map((d) => rec({ kind: 'focus', date: d, level: 2 }));
    expect(phasePattern(f, [], model)[0]).toMatchObject({ phase: 'luteal', focusDays: 3, focus: 2 });
    expect(phasePattern(f.slice(0, 2), [], model)).toEqual([]);
    expect(weekSummary({ mind: f, mood: [], calm: [], practice: [], vent: [] }, { from: '2026-11-16', to: '2026-11-22' })).toMatchObject({ any: true, focus: 'foggy' });
    expect(mindForReport(f, [], model, { from: '2026-11-01', to: '2026-11-24' })).toMatchObject({ focusDays: 3, focusAvg: 2 });
  });
});
