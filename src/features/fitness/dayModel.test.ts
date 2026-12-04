import { describe, expect, it } from 'vitest';
import type { CalendarItem, Routine, Workout } from '../../lib/db/entities.ts';
import type { Occurrence } from '../../lib/calendar.ts';
import { buildWeek, doneDays, exerciseShort, markOf, previewFit, previewText } from './dayModel.ts';
import { EXERCISES } from '../../lib/fitness/library.ts';
import { rowsOf } from './exerciseRows.ts';

const routine = (id: string, steps: Routine['steps']): Routine => ({ id, name: id, kind: 'workout', steps, defaultRepeat: { kind: 'none' }, createdAt: '', updatedAt: '' } as unknown as Routine);
const squat = { id: 's1', title: 'Squat', sets: 3, reps: 8 }, row = { id: 's2', title: 'Row', sets: 3, reps: 10 }, plank = { id: 's3', title: 'Plank', sets: 3, durationSec: 30 }, cardio = EXERCISES.find((e) => e.kind === 'cardio')!, walk = { id: 's4', title: cardio.name.en, exerciseRef: cardio.id, durationSec: 1800 };
const leg = routine('leg', [squat, row, { id: 's5', title: 'Lunge', sets: 3, reps: 10 }, { id: 's6', title: 'Bridge', sets: 3, reps: 12 }, { id: 's7', title: 'Calf', sets: 3, reps: 15 }]);
const upper = routine('upper', [row]);
const item = (routineId: string): CalendarItem => ({ id: `i-${routineId}`, title: routineId, type: 'workout', routineId, recurrence: { kind: 'once', startDate: '2026-11-09' }, createdAt: '', updatedAt: '' } as CalendarItem);
const occ = (routineId: string, date: string, status: Occurrence['status'] = 'pending'): Occurrence => ({ key: `${routineId}@${date}`, itemId: `i-${routineId}`, item: item(routineId), series: item(routineId), date, originDate: date, status });
const work = (routineId: string, date: string, names: string[]): Workout => ({ id: `w-${routineId}-${date}`, date, durationMin: 0, kind: 'strength', title: routineId, routineId, exercises: names.map((name) => ({ name, sets: [{ reps: 8, done: true }] })), createdAt: '', updatedAt: '' } as unknown as Workout);
const days = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'];

describe('week model', () => {
  const week = buildWeek({
    days, routines: [leg, upper],
    occurrences: [occ('leg', '2026-11-09'), occ('leg', '2026-11-11', 'skipped'), occ('leg', '2026-11-13'), occ('upper', '2026-11-13'), occ('upper', '2026-11-15')],
    workouts: [work('leg', '2026-11-09', ['Squat', 'Row', 'Lunge', 'Bridge', 'Calf']), work('leg', '2026-11-13', ['Squat']), work('upper', '2026-11-12', ['Row'])],
  });
  const at = (d: string) => week.find((x) => x.day === d)!;
  it('a fully ticked planned workout is done', () => { expect(at('2026-11-09').mark).toBe('done'); expect(at('2026-11-09').entries[0].state).toBe('done'); });
  it('a rest day has no entries and no mark', () => { expect(at('2026-11-10')).toMatchObject({ entries: [], mark: 'rest' }); });
  it('a skipped workout keeps its entry and a skipped mark', () => { expect(at('2026-11-11').entries[0].state).toBe('skipped'); expect(at('2026-11-11').mark).toBe('skipped'); });
  it('a ticked workout nobody planned still shows, as done', () => { expect(at('2026-11-12').entries[0]).toMatchObject({ state: 'done', occ: undefined }); expect(at('2026-11-12').mark).toBe('done'); });
  it('several workouts on one day: a half done one keeps the day as planned', () => {
    expect(at('2026-11-13').entries.map((e) => e.state)).toEqual(['partial', 'planned']);
    expect(at('2026-11-13').mark).toBe('planned');
  });
  it('a future workout is planned', () => { expect(at('2026-11-15').mark).toBe('planned'); });
  it('the done occurrence status counts even without ticks', () => { expect(buildWeek({ days: ['2026-11-09'], routines: [leg], occurrences: [occ('leg', '2026-11-09', 'done')], workouts: [] })[0].mark).toBe('done'); });
  it('marks: planned beats done beats skipped beats rest', () => {
    expect(markOf([{ state: 'done' }, { state: 'planned' }])).toBe('planned');
    expect(markOf([{ state: 'skipped' }, { state: 'done' }])).toBe('done');
    expect(markOf([{ state: 'skipped' }])).toBe('skipped');
    expect(markOf([])).toBe('rest');
  });
});

describe('preview text', () => {
  it('two exercises then +3', () => expect(previewText(rowsOf(leg))).toBe('Squat 3×8 · Row 3×10 · +3'));
  it('no "+n" when everything fits', () => expect(previewText(rowsOf(upper))).toBe('Row 3×10'));
  it('holds show seconds and cardio shows minutes', () => { expect(exerciseShort(rowsOf(routine('p', [plank]))[0])).toBe('Plank 3×30 s'); expect(exerciseShort(rowsOf(routine('w', [walk]))[0])).toBe(`${cardio.name.en} 30 min`); });
  it('uses the label function for names', () => expect(previewText(rowsOf(upper), (n) => n.toUpperCase())).toBe('ROW 3×10'));
  it('an empty routine previews nothing', () => expect(previewText([])).toBe(''));
});

describe('preview that fits one line', () => {
  const long = rowsOf(routine('l', [{ id: 'a', title: 'Dumbbell Romanian deadlift', sets: 3, reps: 10 }, { id: 'b', title: 'Glute bridge', sets: 4, reps: 13 }, { id: 'c', title: 'Row', sets: 3, reps: 10 }]));
  it('keeps two short exercises', () => expect(previewFit(rowsOf(leg))).toBe('Squat 3×8 · Row 3×10 · +3'));
  it('drops to one exercise when two would not fit', () => expect(previewFit(long)).toBe('Dumbbell Romanian deadlift 3×10 · +2'));
  it('never drops below one and never adds +0', () => { expect(previewFit(rowsOf(upper))).toBe('Row 3×10'); expect(previewFit([])).toBe(''); });
});

describe('days done this week', () => {
  it('counts a day once however many workouts it holds', () => {
    expect(doneDays([work('leg', '2026-11-09', ['Squat']), work('upper', '2026-11-09', ['Row']), work('leg', '2026-11-11', ['Squat'])], days)).toBe(2);
  });
  it('ignores other weeks and workouts with nothing done', () => {
    const empty = { ...work('leg', '2026-11-10', []), exercises: [] } as Workout;
    expect(doneDays([work('leg', '2026-11-02', ['Squat']), empty], days)).toBe(0);
  });
});
