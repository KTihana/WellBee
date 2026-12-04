import { describe, expect, it } from 'vitest';
import type { FoodLogEntry, MoodEntry, Period, SleepEntry } from './db/entities.ts';
import { addDays } from './recurrence.ts';
import { buildRows, compare, cycleOn, insights, MIN_GROUP, strengthOf, type NightRow } from './sleep-insights.ts';

const base = { id: 'x', v: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
const night = (date: string, durationMin: number, extra: Partial<SleepEntry> = {}): SleepEntry => ({ ...base, id: date, date, durationMin, ...extra }) as SleepEntry;
const row = (i: number, dur: number, alcohol: boolean, q = 3): NightRow => ({ date: addDays('2026-03-01', i), durationMin: dur, quality: q, factors: { alcohol } });

describe('compare', () => {
  it('needs enough nights in both groups', () => {
    expect(compare([400, 410, 420, 430], [480, 490, 500, 470, 480])).toBeUndefined();
    expect(compare([400, 410, 420, 430, 440], [480, 490, 500, 470, 480])).toBeDefined();
    expect(MIN_GROUP).toBe(5);
  });
  it('returns the difference and its size', () => {
    const c = compare([400, 420, 410, 430, 440], [480, 500, 490, 470, 510])!;
    expect(c.diff).toBeCloseTo(-70, 0);
    expect(c.d).toBeLessThan(-0.8);
  });
  it('has no answer when nothing varies', () => { expect(compare([1, 1, 1, 1, 1], [1, 1, 1, 1, 1])).toBeUndefined(); });
  it('names the strength', () => {
    expect(strengthOf(0.1)).toBeUndefined();
    expect(strengthOf(-0.3)).toBe('weak'); expect(strengthOf(0.6)).toBe('moderate'); expect(strengthOf(1.2)).toBe('clear');
  });
});

describe('insights', () => {
  it('finds a clear pattern with the honest numbers', () => {
    const rows = [...[0, 1, 2, 3, 4, 5].map((i) => row(i, 400 + i * 5, true)), ...[6, 7, 8, 9, 10, 11].map((i) => row(i, 480 + (i % 3) * 5, false))];
    const [a] = insights(rows);
    expect(a).toMatchObject({ factor: 'alcohol', metric: 'duration', effect: 'hurts', nYes: 6, nNo: 6, strength: 'clear' });
    expect(Math.round(a.diff)).toBe(-72);
  });
  it('shows nothing with too few nights, a tiny difference, or unknown factors', () => {
    expect(insights([0, 1, 2, 3].map((i) => row(i, 400, true)).concat([4, 5, 6, 7, 8, 9].map((i) => row(i, 480, false))))).toEqual([]);
    const tiny = [...[0, 1, 2, 3, 4, 5].map((i) => row(i, 480 + (i % 2) * 20, true)), ...[6, 7, 8, 9, 10, 11].map((i) => row(i, 484 + (i % 2) * 20, false))];
    expect(insights(tiny)).toEqual([]);
    expect(insights([])).toEqual([]);
  });
  it('can report quality when length is flat', () => {
    const rows = [...[0, 1, 2, 3, 4, 5].map((i) => row(i, 450, false, 4 + (i % 2) * 1)), ...[6, 7, 8, 9, 10, 11].map((i) => row(i, 450, true, 2 + (i % 2) * 0.5))];
    const out = insights(rows.map((r) => ({ ...r, durationMin: 450 })));
    expect(out[0]).toMatchObject({ metric: 'quality', effect: 'hurts' });
  });
});

describe('cycle estimate', () => {
  const p = (start: string, end?: string): Period => ({ ...base, id: start, start, end }) as Period;
  const periods = [p('2026-01-01', '2026-01-05'), p('2026-01-29', '2026-02-02'), p('2026-02-26')];
  it('needs two periods', () => { expect(cycleOn([p('2026-01-01')], '2026-01-10')).toBeNull(); });
  it('gives day and phase', () => {
    expect(cycleOn(periods, '2026-03-02')).toMatchObject({ day: 5, phase: 'period', lengthDays: 28 });
    expect(cycleOn(periods, '2026-03-10')).toMatchObject({ day: 13, phase: 'follicular' });
    expect(cycleOn(periods, '2026-03-20')).toMatchObject({ day: 23, phase: 'luteal' });
    expect(cycleOn(periods, '2026-06-20')).toBeNull();
  });
});

describe('buildRows', () => {
  const food = (date: string, time: string): FoodLogEntry => ({ ...base, id: date + time, date, time, meal: 'dinner', name: 'x', grams: 1, nutrients: {}, kcal: 1, source: 'manual' }) as unknown as FoodLogEntry;
  const mood = (date: string, m: string): MoodEntry => ({ ...base, id: date + m, date, time: '20:00', mood: m, colour: '#000', tags: [] });
  it('reads the evening before the night', () => {
    const rows = buildRows({
      sleep: [night('2026-03-02', 420, { bedTime: '23:00', wakeTime: '06:00', quality: 3, disturbances: ['alcohol'], caffeineLastTime: '17:30' })],
      food: [food('2026-03-01', '21:15')], mood: [mood('2026-03-01', 'low')], workouts: [], periods: [], usualBed: '23:00',
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].factors).toMatchObject({ alcohol: true, caffeine: true, lateMeal: true, lowMood: true, workout: false, screens: false });
    expect(rows[0].factors.luteal).toBeUndefined();
  });
  it('treats missing data as unknown, and skips naps', () => {
    const rows = buildRows({ sleep: [night('2026-03-02', 480, { bedTime: '23:00', kind: 'nap' }), night('2026-03-03', 480)], food: [food('2026-03-02', '18:00')], mood: [], workouts: [], periods: [], usualBed: '23:00' });
    expect(rows).toHaveLength(1);
    expect(rows[0].factors.lateMeal).toBe(false);
    expect(rows[0].factors.lowMood).toBeUndefined();
    expect(rows[0].factors.caffeine).toBeUndefined();
    expect(rows[0].factors.alcohol).toBeUndefined();
  });
  it('a removed night is gone from the rows', () => {
    expect(buildRows({ sleep: [{ ...night('2026-03-02', 480), deletedAt: '2026-03-03T00:00:00Z' }], food: [], mood: [], workouts: [], periods: [], usualBed: '23:00' })).toEqual([]);
  });
});

describe('nightContext', () => {
  it('collects what was logged around a night', async () => {
    const { nightContext } = await import('./sleep-insights.ts');
    const c = nightContext({
      sleep: [night('2026-03-02', 420, { bedTime: '23:00', quality: 2, disturbances: ['noise'] })],
      food: [{ ...base, id: 'f', date: '2026-03-01', time: '22:10', meal: 'dinner', name: 'x', grams: 1, nutrients: {}, kcal: 1, source: 'manual' } as unknown as FoodLogEntry],
      mood: [{ ...base, id: 'm', date: '2026-03-01', time: '20:00', mood: 'rough', colour: '#000', tags: [] }], workouts: [], periods: [], usualBed: '23:00',
    }, '2026-03-02');
    expect(c).toMatchObject({ lateMealTime: '22:10', mood: 'rough', disturbances: ['noise'] });
    expect(c.night?.quality).toBe(2);
    expect(c.cycle).toBeUndefined();
    expect(nightContext({ sleep: [], food: [], mood: [], workouts: [], periods: [], usualBed: '23:00' }, '2026-03-02')).toEqual({ night: undefined, lateMealTime: undefined, mood: undefined, cycle: undefined, disturbances: [] });
  });
});
