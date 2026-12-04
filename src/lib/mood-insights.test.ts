import { describe, expect, it } from 'vitest';
import type { MoodEntry, Period, SleepEntry, Workout } from './db/entities.ts';
import { addDays } from './recurrence.ts';
import { MIN_GROUP } from './sleep-insights.ts';
import { buildRows, lateLutealOn, moodInsights, patternsFrom, stressOn, type DayRow } from './mood-insights.ts';

const base = { id: 'x', v: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
const mood = (date: string, m: string, extra: Partial<MoodEntry> = {}): MoodEntry => ({ ...base, id: date + m, date, time: '20:00', mood: m, colour: '#000', tags: [], ...extra }) as MoodEntry;
const night = (date: string, durationMin: number, extra: Partial<SleepEntry> = {}): SleepEntry => ({ ...base, id: 's' + date, date, durationMin, ...extra }) as SleepEntry;
const row = (i: number, lowMood: boolean, shortSleep?: boolean, extra: Partial<DayRow['factors']> = {}): DayRow => ({ date: addDays('2026-03-01', i), lowMood, factors: { shortSleep, ...extra } });
const day0 = '2026-03-01';
const empty = { mood: [], sleep: [], periods: [], workouts: [], activity: [], food: [] };

describe('moodInsights', () => {
  it('finds a clear pattern with the honest counts', () => {
    const rows = [...[0, 1, 2, 3, 4, 5].map((i) => row(i, i < 5, true)), ...[6, 7, 8, 9, 10, 11].map((i) => row(i, i === 6, false))];
    const [a] = moodInsights(rows);
    expect(a).toMatchObject({ factor: 'shortSleep', outcome: 'lowMood', effect: 'more', nYes: 6, yes: 5, nNo: 6, no: 1, strength: 'clear' });
  });
  it('shows "less" when the thing goes with fewer low days', () => {
    const rows = [...[0, 1, 2, 3, 4, 5].map((i) => row(i, false, false, { workout: true })), ...[6, 7, 8, 9, 10, 11].map((i) => row(i, i < 10, false, { workout: false }))];
    expect(moodInsights(rows)[0]).toMatchObject({ factor: 'workout', effect: 'less' });
  });
  it('needs MIN_GROUP days on both sides', () => {
    expect(MIN_GROUP).toBe(5);
    const rows = [...[0, 1, 2, 3].map((i) => row(i, true, true)), ...[4, 5, 6, 7, 8, 9].map((i) => row(i, false, false))];
    expect(moodInsights(rows)).toEqual([]);
  });
  it('hides small differences and unknown days', () => {
    const small = [...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => row(i, i < 3, true)), ...[10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((i) => row(i, i < 14, false))];
    expect(moodInsights(small)).toEqual([]); // 30% vs 40%
    expect(moodInsights([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => row(i, i % 2 === 0, undefined)))).toEqual([]);
    expect(moodInsights([])).toEqual([]);
  });
  it('compares stress too and keeps the stronger outcome per thing, at most 3', () => {
    const rows: DayRow[] = [];
    for (let i = 0; i < 12; i++) rows.push({ date: addDays(day0, i), lowMood: false, stressed: i < 6, factors: { busy: i < 6, workout: i < 6, shortSleep: i < 6, luteal: i < 6, poorSleep: i < 6 } });
    const out = moodInsights(rows);
    expect(out).toHaveLength(3);
    expect(out.every((o) => o.outcome === 'stressed' && o.effect === 'more')).toBe(true);
  });
});

describe('buildRows', () => {
  it('builds one row per mood day with the evening state, sleep, workout and stress', () => {
    const rows = buildRows({
      ...empty,
      mood: [mood('2026-03-02', 'great', { time: '08:00' }), mood('2026-03-02', 'rough', { time: '21:00', stress: 4 }), mood('2026-03-03', 'good')],
      sleep: [night('2026-03-02', 330, { quality: 2 }), night('2026-03-03', 450, { quality: 4 })],
      workouts: [{ ...base, id: 'w', date: '2026-03-03', durationMin: 30, kind: 'strength', title: 'x', exercises: [] } as Workout],
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ date: '2026-03-02', lowMood: true, stressed: true });
    expect(rows[0].factors).toMatchObject({ shortSleep: true, poorSleep: true, workout: false });
    expect(rows[1]).toMatchObject({ lowMood: false, stressed: undefined });
    expect(rows[1].factors).toMatchObject({ shortSleep: false, poorSleep: false, workout: true });
    expect(rows[1].factors.busy).toBeUndefined(); // no calendar data
  });
  it('counts busy days only when there is calendar data', () => {
    const rows = buildRows({ ...empty, mood: [mood('2026-03-02', 'okay'), mood('2026-03-03', 'okay')], itemsByDay: new Map([['2026-03-02', 5]]) });
    expect(rows.map((r) => r.factors.busy)).toEqual([true, false]);
  });
  it('flags caffeine after the cutoff and active days', () => {
    const rows = buildRows({
      ...empty, caffeineCutoff: '15:00',
      mood: [mood('2026-03-02', 'okay'), mood('2026-03-03', 'okay')],
      food: [{ ...base, id: 'f', date: '2026-03-02', time: '16:30', meal: 'snack', name: 'Coffee', grams: 200 } as never, { ...base, id: 'g', date: '2026-03-03', time: '09:00', meal: 'breakfast', name: 'Coffee', grams: 200 } as never],
      activity: [{ ...base, id: 'a', date: '2026-03-02', steps: 9000, source: 'manual' }, { ...base, id: 'b', date: '2026-03-03', steps: 3000, source: 'manual' }],
    });
    expect(rows.map((r) => r.factors.caffeineLate)).toEqual([true, false]);
    expect(rows.map((r) => r.factors.active)).toEqual([true, false]);
  });
});

describe('late luteal', () => {
  const periods = (starts: string[]): Period[] => starts.map((start) => ({ ...base, id: start, start, end: addDays(start, 4) }) as Period);
  const p = periods(['2026-01-01', '2026-01-29', '2026-02-26']);
  it('is the last 7 days of a 28-day cycle', () => {
    expect(lateLutealOn(p, '2026-03-14')).toBe(false); // cycle day 17
    expect(lateLutealOn(p, '2026-03-20')).toBe(true); // day 23
    expect(lateLutealOn(p, '2026-03-04')).toBe(false); // follicular
  });
  it('is unknown without two periods', () => { expect(lateLutealOn(periods(['2026-02-26']), '2026-03-20')).toBeUndefined(); });
});

describe('end to end', () => {
  it('stays empty with no data and finds a short-sleep pattern in 12 days', () => {
    expect(patternsFrom(empty)).toEqual([]);
    const moods: MoodEntry[] = [], sleep: SleepEntry[] = [];
    for (let i = 0; i < 12; i++) { const d = addDays(day0, i); const short = i < 6; sleep.push(night(d, short ? 320 : 470)); moods.push(mood(d, short && i < 5 ? 'low' : 'good')); }
    const [a] = patternsFrom({ ...empty, mood: moods, sleep });
    expect(a).toMatchObject({ factor: 'shortSleep', outcome: 'lowMood', effect: 'more' });
  });
  it('stressOn reads the strongest stress of a day', () => {
    expect(stressOn([mood(day0, 'okay', { stress: 2 }), mood(day0, 'low', { stress: 4 }), mood('2026-03-02', 'low', { stressLevel: 3 })], day0)).toBe(5); // legacy 4 = Very high = 5
    expect(stressOn([], day0)).toBe(0);
  });
});
