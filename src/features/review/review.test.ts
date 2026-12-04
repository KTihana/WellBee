import { describe, expect, it } from 'vitest';
import type { FoodLogEntry, MoodEntry, SleepEntry, WaterEntry, Workout } from '../../lib/db/entities.ts';
import { buildReview, hasContent, nudgeSpan, type ReviewInput } from './review.ts';

const TODAY = '2026-11-15'; // a Sunday
const d = (back: number) => { const x = new Date('2026-11-15T12:00:00'); x.setDate(x.getDate() - back); return x.toISOString().slice(0, 10); };
const food = (date: string, n: Record<string, number> = { kcal: 500, protein: 20, fe: 3 }): FoodLogEntry[] => [0, 1].map((i) => ({ id: `${date}${i}`, date, meal: 'lunch', name: 'x', grams: 100, kcal: n.kcal ?? 0, nutrients: n, createdAt: '', updatedAt: '' }) as unknown as FoodLogEntry);
const sleep = (date: string, durationMin: number, quality?: 1 | 2 | 3 | 4 | 5): SleepEntry => ({ id: `s${date}`, date, durationMin, quality, createdAt: '', updatedAt: '' }) as unknown as SleepEntry;
const mood = (date: string, m: string): MoodEntry => ({ id: `m${date}`, date, mood: m, colour: '#000', tags: [], createdAt: '', updatedAt: '' }) as unknown as MoodEntry;
const water = (date: string, ml: number): WaterEntry => ({ id: `w${date}${ml}`, date, ml, createdAt: '', updatedAt: '' }) as unknown as WaterEntry;
const workout = (date: string, durationMin: number): Workout => ({ id: `k${date}`, date, durationMin, kind: 'strength', title: 'x', exercises: [], createdAt: '', updatedAt: '' }) as unknown as Workout;
const base: ReviewInput = { today: TODAY, span: 'week', food: [], water: [], sleep: [], mood: [], workouts: [], targets: { fe: { amount: 16, kind: 'min' }, na: { amount: 2000, kind: 'max' } } };

describe('buildReview', () => {
  it('shows nothing without logs: no zero rows', () => {
    const r = buildReview(base);
    expect(hasContent(r)).toBe(false);
    expect(r.wins).toEqual([]); expect(r.changes).toEqual([]); expect(r.focus).toBeUndefined();
  });
  it('a section needs at least 3 logged days; two days of food say nothing', () => {
    expect(buildReview({ ...base, food: [d(0), d(1)].flatMap((x) => food(x)) }).stats).toEqual([]);
    const r = buildReview({ ...base, food: [d(0), d(1), d(2)].flatMap((x) => food(x)) });
    expect(r.stats[0]).toMatchObject({ k: 'food', days: 3, kcal: 1000 });
  });
  it('wins are plain good facts: food days when at least half the days, nights with 7 h or more, workouts', () => {
    const r = buildReview({ ...base, food: [0, 1, 2, 3].flatMap((i) => food(d(i))), sleep: [0, 1, 2].map((i) => sleep(d(i), 450)), workouts: [workout(d(1), 40), workout(d(3), 30)] });
    expect(r.wins).toEqual([{ k: 'foodDays', n: 4, of: 7 }, { k: 'sleepGoal', n: 3 }, { k: 'workouts', n: 2, min: 70 }]);
  });
  it('mood: most frequent level, only with 3 check-ins', () => {
    expect(buildReview({ ...base, mood: [mood(d(0), 'good'), mood(d(1), 'good')] }).stats).toEqual([]);
    expect(buildReview({ ...base, mood: [mood(d(0), 'good'), mood(d(1), 'okay'), mood(d(2), 'good')] }).stats[0]).toMatchObject({ k: 'mood', level: 'good' });
  });
  it('water counts days with water logged, as a daily average', () => {
    const r = buildReview({ ...base, water: [d(0), d(1), d(2)].flatMap((x) => [water(x, 800), water(x, 700)]) });
    expect(r.stats[0]).toMatchObject({ k: 'water', ml: 1500, days: 3 });
  });
  it('changes are told only when both periods have enough data', () => {
    const cur = [0, 1, 2].map((i) => sleep(d(i), 480));
    expect(buildReview({ ...base, sleep: cur }).changes).toEqual([]);
    const prev = [7, 8, 9].map((i) => sleep(d(i), 400));
    expect(buildReview({ ...base, sleep: [...cur, ...prev] }).changes).toEqual([{ k: 'sleep', dir: 'up', from: 400, to: 480 }]);
  });
  it('the next focus is the biggest nutrient gap (caps never), else short sleep', () => {
    const lowIron = [0, 1, 2].flatMap((i) => food(d(i), { kcal: 500, protein: 20, fe: 4, na: 5000 }));
    expect(buildReview({ ...base, food: lowIron }).focus).toMatchObject({ k: 'gap', nutrient: 'fe' });
    const ok = [0, 1, 2].flatMap((i) => food(d(i), { kcal: 500, protein: 20, fe: 20 }));
    expect(buildReview({ ...base, food: ok, sleep: [0, 1, 2].map((i) => sleep(d(i), 380)) }).focus).toEqual({ k: 'sleep', minutes: 380 });
    expect(buildReview({ ...base, food: ok, sleep: [0, 1, 2].map((i) => sleep(d(i), 480)) }).focus).toBeUndefined();
  });
  it('the month uses 30 days and needs 8 logged days', () => {
    const r = buildReview({ ...base, span: 'month', sleep: [0, 1, 2, 3, 4, 5, 6].map((i) => sleep(d(i), 450)) });
    expect(r.stats).toEqual([]);
    expect(buildReview({ ...base, span: 'month', sleep: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => sleep(d(i), 450)) }).stats[0]).toMatchObject({ k: 'sleep', nights: 8 });
  });
});

describe('nudgeSpan', () => {
  it('Sunday = week, the 1st = month, other days nothing', () => {
    expect(nudgeSpan('2026-11-15')).toBe('week');
    expect(nudgeSpan('2026-12-01')).toBe('month');
    expect(nudgeSpan('2026-11-12')).toBeNull();
  });
  it('patterns: month only, and only when both groups have 5 days', () => {
    const hab = (date: string) => ({ id: `h${date}`, date, time: '21:00', kind: 'cannabis', category: 'private', createdAt: '', updatedAt: '' }) as never;
    const nights = [...Array(6).keys()].map((i) => sleep(d(i * 2 + 1), 330)).concat([...Array(8).keys()].map((i) => sleep(d(i * 2 + 40), 450)));
    const habits = { habits: [...Array(6).keys()].map((i) => hab(d(i * 2 + 2))), dreams: [], readings: [], cycleDays: [] };
    const m = buildReview({ ...base, span: 'month', sleep: nights, habits });
    expect(m.patterns).toHaveLength(1);
    expect(m.patterns[0]).toMatchObject({ habit: 'cannabis', outcome: 'sleep', withHabit: { n: 6 }, without: { n: 8 } });
    expect(buildReview({ ...base, span: 'week', sleep: nights, habits }).patterns).toEqual([]);
    expect(buildReview({ ...base, span: 'month', sleep: nights.slice(0, 8), habits }).patterns).toEqual([]);
  });
});
