import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Workout } from '../db/entities.ts';
import { repRangeFor, applySuggestion, beat, classifyExercise, dumbbellStep, liftsUp, PROGRESSION_EVIDENCE, recentSessions, suggest, worthShowing, type PastSession } from './progress.ts';

const sess = (date: string, sets: [number, number?][], effort?: number): PastSession => ({ date, sets: sets.map(([reps, weightKg]) => ({ reps, ...(weightKg != null ? { weightKg } : {}) })), ...(effort ? { effort } : {}) });
const rows = (n: number, reps: number, kg?: number): [number, number?][] => Array.from({ length: n }, () => [reps, kg] as [number, number?]);
const meta = { repRange: [8, 10] as [number, number] };

describe('suggest', () => {
  it('nothing without history', () => { expect(suggest({ sessions: [], name: 'Bench press' })).toBeNull(); });
  it('upper barbell: all sets at the top of the range adds 2.5 kg and restarts at the low end', () => {
    const s = suggest({ sessions: [sess('2026-11-01', rows(3, 10, 20))], name: 'Barbell row', meta })!;
    expect(s).toMatchObject({ kind: 'add', reason: 'topOfRange', weightKg: 22.5, reps: 8, repsLo: 8, repsHi: 10, evidence: PROGRESSION_EVIDENCE });
  });
  it('lower body adds 5 kg', () => {
    expect(suggest({ sessions: [sess('2026-11-01', rows(3, 10, 60))], name: 'Back squat', meta })).toMatchObject({ kind: 'add', weightKg: 65 });
  });
  it('dumbbells go to the next dumbbell', () => {
    expect(suggest({ sessions: [sess('2026-11-01', rows(3, 10, 8))], name: 'Dumbbell curl', meta })).toMatchObject({ weightKg: 9 });
    expect(suggest({ sessions: [sess('2026-11-01', rows(3, 10, 12.5))], name: 'DB shoulder press', meta })).toMatchObject({ weightKg: 15 });
    expect([dumbbellStep(9), dumbbellStep(20), dumbbellStep(30)]).toEqual([1, 2.5, 5]);
  });
  it('bodyweight adds one rep', () => {
    expect(suggest({ sessions: [sess('2026-11-01', rows(3, 10))], name: 'Push-ups', meta })).toMatchObject({ kind: 'add', reason: 'topOfRangeReps', reps: 11 });
  });
  it('inside the range but not at the top: nothing to say', () => {
    const s = suggest({ sessions: [sess('2026-11-01', [[10, 20], [9, 20], [8, 20]])], name: 'Barbell row', meta });
    expect(s).toMatchObject({ kind: 'hold' });
    expect(worthShowing(s)).toBe(false);
  });
  it('maxed effort holds the load even at the top of the range', () => {
    expect(suggest({ sessions: [sess('2026-11-01', rows(3, 10, 20), 9)], name: 'Barbell row', meta })).toMatchObject({ kind: 'hold', weightKg: 20 });
  });
  it('below range: keep once, one step lighter after two in a row', () => {
    const low = sess('2026-11-01', rows(3, 6, 20));
    expect(suggest({ sessions: [low], name: 'Barbell row', meta })).toMatchObject({ kind: 'hold', reason: 'belowRange', weightKg: 20 });
    const s = suggest({ sessions: [low, sess('2026-10-25', [[7, 20], [6, 20], [6, 20]])], name: 'Barbell row', meta })!;
    expect(s).toMatchObject({ kind: 'below', weightKg: 17.5 });
    expect(s.evidence).toBeUndefined();
  });
  it('two stalled sessions: a deload of about 10%, no evidence label', () => {
    const s = suggest({ sessions: [sess('2026-11-08', rows(3, 8, 40)), sess('2026-11-01', rows(3, 8, 40)), sess('2026-10-25', rows(3, 8, 40))], name: 'Bench press', meta })!;
    expect(s).toMatchObject({ kind: 'deload', reason: 'stalled', weightKg: 35 });
    expect(s.evidence).toBeUndefined();
  });
  it('progress in between is not a stall', () => {
    const s = suggest({ sessions: [sess('2026-11-08', rows(3, 8, 40)), sess('2026-11-01', rows(3, 8, 40)), sess('2026-10-25', rows(3, 8, 37.5))], name: 'Bench press', meta })!;
    expect(s.kind).toBe('hold');
  });
  it('a cycle lighter day never adds', () => {
    expect(suggest({ sessions: [sess('2026-11-01', rows(3, 10, 20))], name: 'Barbell row', meta, lighterDay: true })).toMatchObject({ kind: 'hold', reason: 'lighterDay' });
  });
  it('DNA emphasis changes the range only when given', () => {
    const base = { sessions: [sess('2026-11-01', rows(3, 10, 20))], name: 'Barbell row' };
    expect(suggest({ ...base, emphasis: 'power' })).toMatchObject({ kind: 'add', repsLo: 5, repsHi: 10 });
    expect(suggest({ ...base, emphasis: 'endurance' })).toMatchObject({ kind: 'hold' }); // 10 reps is inside 8-15
    expect(suggest(base)).toMatchObject({ repsLo: 8, repsHi: 12, kind: 'hold' });
  });
  it('library metadata wins over the name guess', () => {
    expect(classifyExercise('Leg press', true)).toEqual({ equipment: 'machine', lower: true });
    expect(classifyExercise('Odd lift', true, { equipment: 'dumbbell', lower: true })).toEqual({ equipment: 'dumbbell', lower: true });
  });
  it('applySuggestion sets reps and kg on every set and keeps done flags', () => {
    const s = suggest({ sessions: [sess('2026-11-01', rows(3, 10, 20))], name: 'Barbell row', meta })!;
    expect(applySuggestion([{ reps: 10, weightKg: 20, done: false }, { reps: 10, weightKg: 20, done: true }], s)).toEqual([{ reps: 8, weightKg: 22.5, done: false }, { reps: 8, weightKg: 22.5, done: true }]);
  });
  it('the evidence id exists in docs/evidence/research.json', () => {
    const item = (JSON.parse(readFileSync('docs/evidence/research.json', 'utf8')) as { items: { id: string; grade: { badge: string } }[] }).items.find((i) => i.id === PROGRESSION_EVIDENCE.id);
    expect(item?.grade.badge.toLowerCase()).toBe(PROGRESSION_EVIDENCE.level);
  });
});

const w = (date: string, name: string, sets: [number, number?][], extra: Partial<Workout> = {}): Workout => ({ id: date + name, createdAt: '', updatedAt: '', date, durationMin: 30, kind: 'strength', title: 't', exercises: [{ name, sets: sets.map(([reps, weightKg]) => ({ reps, weightKg, done: true })) }], ...extra } as Workout);

describe('history', () => {
  const hist = [w('2026-10-20', 'Squat', rows(3, 8, 50)), w('2026-10-27', 'squat', rows(3, 8, 55), { perceivedEffort: 7 }), w('2026-11-03', 'Squat', rows(3, 8, 55)), w('2026-11-04', 'Row', rows(3, 8, 20))];
  it('recentSessions: newest first, same name any case, before the date, at most 3', () => {
    const r = recentSessions(hist, 'SQUAT', '2026-11-09');
    expect(r.map((x) => x.date)).toEqual(['2026-11-03', '2026-10-27', '2026-10-20']);
    expect(r[1].effort).toBe(7);
    expect(recentSessions(hist, 'Squat', '2026-11-03', 1)[0].date).toBe('2026-10-27');
  });
  it('beat: heavier or more reps at the same weight', () => {
    expect(beat(sess('b', rows(3, 8, 60)), sess('a', rows(3, 12, 55)))).toBe(true);
    expect(beat(sess('b', rows(3, 8, 55)), sess('a', rows(3, 8, 55)))).toBe(false);
    expect(beat(sess('b', rows(3, 9, 55)), sess('a', rows(3, 8, 55)))).toBe(true);
  });
  it('liftsUp counts lifts that beat last time; new exercises and undone sets do not count', () => {
    const done = [{ name: 'Squat', sets: [{ reps: 8, weightKg: 60, done: true }] }, { name: 'Row', sets: [{ reps: 8, weightKg: 20, done: true }] }, { name: 'Lunge', sets: [{ reps: 8, weightKg: 10, done: true }] }, { name: 'Squat', sets: [{ reps: 8, weightKg: 90, done: false }] }];
    expect(liftsUp(done, hist, '2026-11-09')).toBe(1);
  });
});

describe('repRangeFor', () => {
  it('DNA first, then the routine step, then the library, then 8-12', () => {
    expect(repRangeFor({ dna: [5, 10], planned: 12, library: [8, 12] })).toEqual([5, 10]);
    expect(repRangeFor({ planned: 10, library: [8, 12] })).toEqual([8, 10]);
    expect(repRangeFor({ planned: 10 })).toEqual([8, 10]);
    expect(repRangeFor({ library: [10, 15] })).toEqual([10, 15]);
    expect(repRangeFor({})).toEqual([8, 12]);
  });
});

describe('timed sets in the coach paths', () => {
  const held = (date: string, seconds: number) => ({ id: date, date, durationMin: 5, kind: 'strength', title: 't', createdAt: '', updatedAt: '', exercises: [{ name: 'Plank', sets: [{ seconds, done: true }] }] }) as unknown as Workout;
  it('saved holds (seconds, no reps) never make a rep suggestion or count as a lift that went up', () => {
    const hist = [held('2026-11-01', 30), held('2026-11-05', 40)];
    expect(recentSessions(hist, 'Plank', '2026-11-10')).toEqual([]);
    expect(suggest({ sessions: recentSessions(hist, 'Plank', '2026-11-10'), name: 'Plank' })).toBeNull();
    expect(liftsUp([{ name: 'Plank', sets: [{ reps: 0, done: true }] }], hist, '2026-11-10')).toBe(0);
  });
});
