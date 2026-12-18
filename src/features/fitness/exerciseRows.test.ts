import { describe, expect, it } from 'vitest';
import type { Routine, Workout } from '../../lib/db/entities.ts';
import { dayStatus, doneCount, editPatch, reorderRows, tickAction, type Row } from './exerciseRows.ts';

const rows: Row[] = [
  { id: 'a', title: 'Barbell back squat', exerciseRef: 'barbell-back-squat', unit: 'reps', sets: 3, reps: 8, restSec: 120 },
  { id: 'b', title: 'Lat pulldown', exerciseRef: 'lat-pulldown', unit: 'reps', sets: 3, reps: 10 },
  { id: 'c', title: 'Plank', unit: 'sec', sets: 3, reps: 30 },
];
const routine = { id: 'starter-full', name: 'Full body' };
const wk = (o: Partial<Workout>): Workout => ({ id: 'w', createdAt: '', updatedAt: '', date: '2026-11-12', durationMin: 40, kind: 'strength', title: 'Full body', routineId: 'starter-full', exercises: [], ...o } as Workout);

describe('done / not done per day', () => {
  const w1 = wk({ id: 'w1', date: '2026-11-12', exercises: [{ name: 'Barbell back squat', sets: [{ reps: 8, done: true }, { reps: 8, done: true }, { reps: 8, done: false }] }] });
  it('counts an exercise as done with one logged set, per day', () => {
    const d1 = dayStatus(rows, [w1], routine.id, '2026-11-12');
    expect(d1.get('a')).toMatchObject({ setsDone: 2, setsPlanned: 3, done: true });
    expect(d1.get('b')?.done).toBe(false);
    expect(doneCount(d1)).toBe(1);
    expect(doneCount(dayStatus(rows, [w1], routine.id, '2026-11-13'))).toBe(0); // another day shows nothing from this one
  });
  it('a one-tap tick creates that day\'s own record and never touches an earlier day', () => {
    const act = tickAction({ routine, row: rows[1], day: '2026-11-13', on: true, workouts: [w1] });
    expect(act.kind).toBe('create');
    if (act.kind !== 'create') return;
    expect(act.data).toMatchObject({ date: '2026-11-13', routineId: 'starter-full', durationMin: 0 });
    expect(act.data.exercises[0].sets).toHaveLength(3);
    expect(w1.exercises).toHaveLength(1);
  });
  it('a second tick the same day updates only that day\'s quick record; untick removes only that exercise, then the empty record', () => {
    const q = wk({ id: 'q', date: '2026-11-13', exercises: [{ name: 'Lat pulldown', exerciseRef: 'lat-pulldown', sets: [{ reps: 10, done: true }] }] });
    const add = tickAction({ routine, row: rows[0], day: '2026-11-13', on: true, workouts: [w1, q] });
    expect(add).toMatchObject({ kind: 'update', id: 'q' });
    if (add.kind === 'update') expect(add.exercises.map((e) => e.name)).toEqual(['Lat pulldown', 'Barbell back squat']);
    expect(tickAction({ routine, row: rows[1], day: '2026-11-13', on: false, workouts: [w1, q] })).toEqual({ kind: 'remove', id: 'q' });
    expect(tickAction({ routine, row: rows[0], day: '2026-11-13', on: false, workouts: [w1, q] })).toEqual({ kind: 'none' });
  });
  it('ticking merges into an existing same-day guided workout instead of spawning a duplicate', () => {
    const guided = wk({ id: 'g', date: '2026-11-13', itemId: 'item', exercises: [{ name: 'Plank', sets: [{ seconds: 30, done: true }] }] });
    const act = tickAction({ routine, row: rows[1], day: '2026-11-13', on: true, workouts: [guided] });
    expect(act.kind).toBe('update');
    if (act.kind === 'update') expect(act.id).toBe('g');
  });
  it('detects Treadmill as cardio (unit min) and formats pace/speed & varying logged sets cleanly', async () => {
    const { isCardioName, cardioPaceSpeed, loggedSummary, rowFromStep } = await import('./exerciseRows.ts');
    expect(isCardioName('Treadmill')).toBe(true);
    expect(isCardioName('Row')).toBe(false);
    expect(rowFromStep({ id: 't1', title: 'Treadmill' }).unit).toBe('min');
    const pace = cardioPaceSpeed(16 * 60 + 3, 1050);
    expect(pace).toEqual({ pace: '15:17', speedKmh: 3.9 });
    expect(loggedSummary(
      { id: 'h1', title: 'Hip abduction', unit: 'reps', sets: 4, reps: 10, weightKg: 70 },
      [
        { reps: 10, weightKg: 70, done: true },
        { reps: 10, weightKg: 70, done: true },
        { reps: 10, weightKg: 70, done: true },
        { reps: 10, weightKg: 80, done: true },
      ],
    )).toBe('4 × 10 · 70–80 kg');
  });
});

describe('editing a saved routine', () => {
  it('marks a ready-made routine edited so it is hers from then on (re-seeding never overwrites it)', () => {
    expect(editPatch({ source: 'wellbee' } as Routine, { name: 'Mine' })).toEqual({ name: 'Mine', edited: true });
    expect(editPatch({ source: 'user' } as Routine, { name: 'Mine' })).toEqual({ name: 'Mine' });
  });
  it('reorders rows by id order', () => {
    expect(reorderRows(rows, ['c', 'a']).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('this week bars', () => {
  const dayAt = (from: string, i: number) => { const d = new Date(`${from}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); };
  it('share of exercises done, 0 to 100, same count as the summary', async () => {
    const { donePct, weekBars } = await import('./exerciseRows.ts');
    expect(donePct(4, 6)).toBe(67); expect(donePct(0, 6)).toBe(0); expect(donePct(6, 6)).toBe(100); expect(donePct(9, 6)).toBe(100); expect(donePct(1, 0)).toBe(0);
    const w = wk({ id: 'x', date: '2026-11-10', exercises: [{ name: 'Barbell back squat', sets: [{ reps: 8, done: true }] }, { name: 'Plank', sets: [{ seconds: 30, done: true }] }] });
    const walk = { id: 'walk', rows: [{ id: 'w1', title: 'Brisk walk', unit: 'min' as const, durationMin: 35 }], plannedDays: [1] };
    const bars = weekBars({ routines: [{ id: 'starter-full', rows, plannedDays: [1, 4] }, walk], workouts: [w], weekFrom: '2026-11-09', dayAt });
    expect(bars.map((b) => b.pct)).toEqual([0, 67, null, 0, null, null, null]); // Mon planned (0 of 4), Tue unplanned but done (2 of 3), Thu planned (0 of 3)
    expect(bars[0]).toMatchObject({ done: 0, total: 4 }); // Monday: full body (3) and the walk (1) are both planned
    expect(bars[1]).toMatchObject({ done: 2, total: 3 });
  });
});
