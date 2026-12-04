import { describe, expect, it } from 'vitest';
import type { Workout } from '../db/entities.ts';
import { bestLoad, dayMinutes, personalRecords, strengthSeries, trackedExercises, weekStreaks, weekTotals } from './stats.ts';

const w = (date: string, name: string, sets: [number, number][], extra: Partial<Workout> = {}): Workout => ({
  id: date + name, createdAt: '', updatedAt: '', date, durationMin: 40, kind: 'strength', title: 'T',
  exercises: [{ name, sets: sets.map(([reps, weightKg]) => ({ reps, weightKg, done: true })) }], ...extra,
}) as Workout;

describe('fitness stats', () => {
  const ws = [w('2026-11-02', 'Leg press', [[10, 60], [8, 65]]), w('2026-11-05', 'Hip thrust', [[10, 40]]), w('2026-11-09', 'leg press', [[8, 75]])];
  it('series: heaviest set per day, oldest first, cut by from', () => {
    expect(strengthSeries(ws, 'leg-press').map((p) => p.kg)).toEqual([65, 75]);
    expect(strengthSeries(ws, 'leg-press', '2026-11-05')).toHaveLength(1);
    expect(bestLoad(strengthSeries(ws, 'leg-press'))?.kg).toBe(75);
  });
  it('tracked exercises: most trained first, same key in two spellings', () => {
    const t = trackedExercises(ws);
    expect(t[0]).toMatchObject({ key: 'leg-press', sessions: 2, last: '2026-11-09' });
    expect(t.map((x) => x.key)).toContain('hip-thrust');
  });
  it('records: best weight per exercise, heaviest first', () => {
    expect(personalRecords(ws).map((r) => [r.key, r.kg, r.reps])).toEqual([['leg-press', 75, 8], ['hip-thrust', 40, 10]]);
  });
  it('undone and deleted sets and workouts are ignored', () => {
    const x = w('2026-11-10', 'Squat', [[5, 100]]); x.exercises[0].sets[0].done = false;
    expect(strengthSeries([x], 'squat')).toEqual([]);
    expect(personalRecords([{ ...ws[0], deletedAt: 'x' } as Workout])).toEqual([]);
  });
  it('week totals and day minutes count every kind', () => {
    const all = [...ws, w('2026-11-10', 'Brisk walk', [], { kind: 'walk', durationMin: 30 })];
    expect(weekTotals(all, '2026-11-09', '2026-11-15')).toEqual({ count: 2, minutes: 70 });
    expect(dayMinutes(all, '2026-11-09')).toEqual([40, 30, 0, 0, 0, 0, 0]);
  });
});

describe('weekStreaks', () => {
  const w = (date: string) => ({ id: date, date, durationMin: 30, kind: 'strength', title: 't', exercises: [], createdAt: '', updatedAt: '' }) as unknown as Workout;
  it('counts weeks in a row; an open week does not break it', () => {
    const ws = [w('2026-10-12'), w('2026-10-27'), w('2026-11-03'), w('2026-11-10')];
    expect(weekStreaks(ws, '2026-11-11')).toEqual({ current: 3, best: 3 });
    expect(weekStreaks([w('2026-10-27'), w('2026-11-03')], '2026-11-11')).toEqual({ current: 2, best: 2 });
    expect(weekStreaks([w('2026-10-13')], '2026-11-11')).toEqual({ current: 0, best: 1 });
  });
});
