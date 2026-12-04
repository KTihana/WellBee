import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CalendarItem, Routine, Workout } from './db/entities.ts';
import { importAesKey } from './crypto/aead.ts';
import { randomBytes } from './crypto/bytes.ts';
import { deleteDatabase } from './db/database.ts';
import { session as dbSession } from './db/session.ts';
import { repos } from './db/repos.ts';
import { holdSeconds, isTimedStep, liftText, adjustTimer, buildExercise, cardioWorkout, kindOf, liftsLines, mmss, normalizeStep, normalizeSteps, lastSets, startTimer, stepKind, summarize, timerFraction, timerLeft, timerOver, toWorkout, withNewSet } from './live.ts';

void webcrypto;
// the finish flow goes through the log service (i18n), which touches `document` at import time
vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
const S = await import('../features/live/session.ts');
const D = await import('../features/live/draft.ts');
const { buildSession, finishSession, swapExerciseIn, useLive, workoutFor } = S;
const base = { createdAt: '', updatedAt: '' };
const wk = (date: string, name: string, sets: [number, number | undefined, boolean][], extra: Partial<Workout> = {}): Workout => ({
  id: date + name, date, durationMin: 30, kind: 'strength', title: 't', exercises: [{ name, sets: sets.map(([reps, weightKg, done]) => ({ reps, weightKg, done })) }], ...base, ...extra,
});

describe('step migration (old plain steps stay valid)', () => {
  it('reads plain text, strings and durationMin', () => {
    expect(normalizeStep({ id: 'a', title: ' Cleanse ' })).toEqual({ id: 'a', title: 'Cleanse' });
    expect(normalizeStep('Squat', () => 'x')).toEqual({ id: 'x', title: 'Squat' });
    expect(normalizeStep({ id: 'b', title: 'Mask', durationMin: 10 }).durationSec).toBe(600);
    expect(normalizeStep({ id: 'b', title: 'Mask', durationMin: 10, durationSec: 90 }).durationSec).toBe(90);
    expect(normalizeSteps(['a', { id: 'z', title: '' }, null, { id: 'k', title: 'ok', sets: 4, reps: 8, weightKg: 20, restSec: 60 }], () => 'n').map((s) => s.title)).toEqual(['a', 'ok']);
    expect(normalizeSteps(undefined)).toEqual([]);
  });
  it('workout steps are exercises even as plain text; others are timed or plain', () => {
    expect(stepKind({ id: '1', title: 'Squat' }, 'workout')).toBe('exercise');
    expect(stepKind({ id: '1', title: 'Mask', durationSec: 60 }, 'skincare')).toBe('timed');
    expect(stepKind({ id: '1', title: 'Cleanse' }, 'skincare')).toBe('plain');
  });
});

describe('last-session prefill', () => {
  const history = [wk('2026-11-01', 'Squat', [[10, 40, true], [10, 40, true], [8, 42.5, true]]), wk('2026-11-05', 'squat', [[10, 45, true], [10, 45, false]]), wk('2026-11-08', 'Row', [[12, 30, true]])];
  it('uses the newest session with a done set for that exercise (case-insensitive), ignoring undone sets', () => {
    expect(lastSets(history, 'Squat')).toEqual([{ reps: 10, weightKg: 45 }]);
    expect(lastSets(history, 'Squat', '2026-11-05')).toEqual([{ reps: 10, weightKg: 40 }, { reps: 10, weightKg: 40 }, { reps: 8, weightKg: 42.5 }]);
    expect(lastSets(history, 'Deadlift')).toBeUndefined();
    expect(lastSets([{ ...history[2], deletedAt: 'x' }], 'Row')).toBeUndefined();
  });
  it('prefills sets, reps and kg from last time, else the routine defaults (3 x 10, 90 s)', () => {
    const fromLast = buildExercise({ id: 's', title: 'Squat', sets: 5, reps: 6, weightKg: 10 }, [{ reps: 10, weightKg: 40 }, { reps: 8, weightKg: 42.5 }], 'e1');
    expect(fromLast.sets).toEqual([{ reps: 10, weightKg: 40, done: false }, { reps: 8, weightKg: 42.5, done: false }]);
    const defaults = buildExercise({ id: 's', title: 'Lunge thing' }, undefined, 'e2');
    expect(defaults.sets).toHaveLength(3);
    expect(defaults.sets[0]).toEqual({ reps: 10, done: false });
    expect(defaults.restSec).toBe(90);
    expect(buildExercise({ title: 'x', sets: 2, reps: 5, weightKg: 7, restSec: 45 }, undefined, 'e3')).toMatchObject({ restSec: 45, sets: [{ reps: 5, weightKg: 7 }, { reps: 5, weightKg: 7 }] });
  });
  it('a new set copies the previous one', () => {
    expect(withNewSet(defaultsEx()).sets.at(-1)).toEqual({ reps: 10, done: false });
  });
});
const defaultsEx = () => buildExercise({ title: 'P' }, undefined, 'e');

describe('timestamp rest timer', () => {
  it('counts from timestamps, not ticks: any gap in updates still reads right', () => {
    const t = startTimer(1_000_000, 90);
    expect(timerLeft(t, 1_000_000)).toBe(90);
    expect(timerLeft(t, 1_000_000 + 30_000)).toBe(60);
    expect(timerLeft(t, 1_000_000 + 89_100)).toBe(1);
    expect(timerOver(t, 1_000_000 + 89_999)).toBe(false);
    expect(timerOver(t, 1_000_000 + 90_000)).toBe(true);
    expect(timerLeft(t, 5_000_000)).toBe(0); // screen was off for a long time
  });
  it('+/-15 s keeps the elapsed time and never goes below 5 s', () => {
    const t = startTimer(0, 90);
    const longer = adjustTimer(t, 15, 30_000);
    expect(timerLeft(longer, 30_000)).toBe(75);
    expect(longer.totalSec).toBe(105);
    expect(timerLeft(adjustTimer(t, -15, 80_000), 80_000)).toBe(5);
    expect(timerFraction(t, 45_000)).toBeCloseTo(0.5);
    expect(timerFraction(t, 999_999)).toBe(1);
  });
  it('formats m:ss', () => { expect(mmss(72)).toBe('1:12'); expect(mmss(5)).toBe('0:05'); expect(mmss(-3)).toBe('0:00'); });
});

describe('summary, saved record and lift lines', () => {
  const ex = [
    { ...buildExercise({ title: 'Squat' }, [{ reps: 10, weightKg: 40 }, { reps: 10, weightKg: 40 }], 'a'), sets: [{ reps: 10, weightKg: 40, done: true }, { reps: 10, weightKg: 40, done: true }] },
    { ...buildExercise({ title: 'Row' }, undefined, 'b'), sets: [{ reps: 8, weightKg: 20, done: true }, { reps: 8, weightKg: 20, done: false }] },
    buildExercise({ title: 'Plank' }, undefined, 'c'),
  ];
  it('counts done sets, volume and duration', () => {
    expect(summarize(ex, 0, 25 * 60000)).toEqual({ setsDone: 3, setsTotal: 7, volumeKg: 960, durationMin: 25, exercisesDone: 2 });
    expect(summarize(ex, 0, 1000).durationMin).toBe(1);
  });
  it('saves only exercises that have a done set', () => {
    const w = toWorkout({ title: 'Leg day', routineId: 'r', itemId: 'i', date: '2026-11-09', exercises: ex, startedAt: new Date(2026, 10, 9, 18, 5).getTime(), endedAt: new Date(2026, 10, 9, 18, 30).getTime() });
    expect(w).toMatchObject({ kind: 'strength', date: '2026-11-09', startTime: '18:05', durationMin: 25, itemId: 'i', routineId: 'r' });
    expect(w.exercises.map((e) => e.name)).toEqual(['Squat', 'Row']);
    expect(liftsLines(w as Workout)).toEqual([{ name: 'Squat', text: '2 × 10 × 40 kg' }, { name: 'Row', text: '1 × 8 × 20 kg' }]);
  });
});

describe('finish: saves the session and marks the occurrence done', () => {
  const routine: Routine = { id: 'r1', kind: 'workout', name: 'Leg day', steps: [{ id: 's1', title: 'Squat', sets: 2, reps: 10, weightKg: 40 }, { id: 's2', title: 'Plank' }], ...base };
  const item: CalendarItem = { id: 'i1', title: 'Leg day', type: 'workout', routineId: 'r1', recurrence: { kind: 'once', startDate: '2026-11-09' }, ...base };
  beforeEach(async () => { await deleteDatabase(); dbSession.unlock(await importAesKey(randomBytes(32))); useLive.setState({ sessions: {} }); });

  it('writes a Workout, links the done completion to it, and a later session prefills from it', async () => {
    const s = buildSession(item, routine, '2026-11-09', []);
    expect(s.exercises.map((e) => e.sets.length)).toEqual([2, 3]);
    useLive.getState().put({ ...s, exercises: s.exercises.map((e, i) => (i === 0 ? { ...e, sets: e.sets.map((x, j) => ({ ...x, done: true, weightKg: j === 0 ? 45 : x.weightKg })) } : e)) });
    const sum = await finishSession(useLive.getState().sessions[s.key], s.startedAt + 20 * 60000);
    expect(sum).toMatchObject({ setsDone: 2, setsTotal: 5, volumeKg: 850, durationMin: 20 });
    const w = await workoutFor('i1', '2026-11-09');
    expect(w?.exercises).toHaveLength(1);
    const comp = (await repos.calendarCompletions.all()).filter((c) => !c.deletedAt);
    expect(comp).toHaveLength(1);
    expect(comp[0]).toMatchObject({ itemId: 'i1', date: '2026-11-09', status: 'done', linkedLogId: w?.id });
    expect(useLive.getState().sessions[s.key].finished?.saved).toBe(true);
    const next = buildSession(item, routine, '2026-11-12', await repos.workouts.all());
    expect(next.exercises[0].sets.map((x) => x.weightKg)).toEqual([45, 40]);
    expect(swapExerciseIn(next, 0, 'Lunge').exercises[0]).toMatchObject({ name: 'Lunge', stepId: 's1' });
  });

  it('nothing done: nothing saved, occurrence stays open', async () => {
    const s = buildSession(item, routine, '2026-11-09', []);
    useLive.getState().put(s);
    const sum = await finishSession(s);
    expect(sum.setsDone).toBe(0);
    expect(await repos.workouts.all()).toHaveLength(0);
    expect(await repos.calendarCompletions.all()).toHaveLength(0);
  });

  it('step-by-step: marks the occurrence done when at least one step was done (no Workout)', async () => {
    const skin: Routine = { ...routine, kind: 'skincare', steps: [{ id: 'a', title: 'Cleanse' }, { id: 'b', title: 'Serum', durationMin: 1 }] };
    const s = buildSession(item, skin, '2026-11-09', []);
    expect(s.mode).toBe('steps');
    expect(s.steps[1].durationSec).toBe(60);
    await finishSession({ ...s, stepState: ['done', 'skipped'] });
    expect(await repos.workouts.all()).toHaveLength(0);
    expect((await repos.calendarCompletions.all())[0]).toMatchObject({ status: 'done' });
  });
});

describe('draft: save, reload, resume', () => {
  const routine: Routine = { id: 'r1', kind: 'workout', name: 'Leg day', steps: [{ id: 's1', title: 'Squat', sets: 2, reps: 10, weightKg: 40 }], ...base };
  const item: CalendarItem = { id: 'i1', title: 'Leg day', type: 'workout', routineId: 'r1', recurrence: { kind: 'once', startDate: '2026-11-09' }, ...base };
  beforeEach(async () => { await deleteDatabase(); dbSession.unlock(await importAesKey(randomBytes(32))); useLive.setState({ sessions: {} }); D.resetDraftsForTest(); });

  it('an unfinished session survives a reload with its ticks and its rest timer timestamp; finishing clears it', async () => {
    const s = buildSession(item, routine, '2026-11-09', [], Date.now(), 'Leg day (today)');
    expect(s.title).toBe('Leg day (today)');
    const rest = startTimer(5000, 90);
    useLive.getState().put({ ...s, rest, exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x, i) => ({ ...x, done: i === 0 })) })) });
    await D.flushDrafts();
    useLive.setState({ sessions: {} }); // "reload": memory is gone
    D.resetDraftsForTest();
    await D.restoreDrafts();
    const back = useLive.getState().sessions[s.key];
    expect(back.exercises[0].sets.map((x) => x.done)).toEqual([true, false]);
    expect(back.rest).toEqual(rest);
    expect(timerLeft(back.rest!, 5000 + 30_000)).toBe(60);
    expect(back.history).toEqual([]);
    await finishSession(back, Date.now() + 60000);
    await D.flushDrafts();
    useLive.setState({ sessions: {} }); D.resetDraftsForTest();
    await D.restoreDrafts();
    expect(Object.keys(useLive.getState().sessions)).toHaveLength(0);
  });
});

describe('stale drafts are saved, not dropped', () => {
  it('a draft older than 3 days becomes a partial workout and its draft row is cleared', async () => {
    const routine: Routine = { id: 'r1', kind: 'workout', name: 'Leg day', steps: [{ id: 's1', title: 'Squat', sets: 2, reps: 10, weightKg: 40 }], ...base };
    const item: CalendarItem = { id: 'i1', title: 'Leg day', type: 'workout', routineId: 'r1', recurrence: { kind: 'once', startDate: '2026-11-01' }, ...base };
    await deleteDatabase(); dbSession.unlock(await importAesKey(randomBytes(32))); useLive.setState({ sessions: {} }); D.resetDraftsForTest();
    const s = buildSession(item, routine, '2026-11-01', [], Date.now() - 5 * 864e5);
    useLive.getState().put({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x, i) => ({ ...x, done: i === 0 })) })) });
    await D.flushDrafts();
    useLive.setState({ sessions: {} }); D.resetDraftsForTest();
    await D.restoreDrafts();
    expect(Object.keys(useLive.getState().sessions)).toHaveLength(0);
    const ws = await repos.workouts.all();
    expect(ws).toHaveLength(1);
    expect(ws[0]).toMatchObject({ date: '2026-11-01', title: 'Leg day' });
    expect(ws[0].exercises[0].sets.filter((x) => x.done)).toHaveLength(1);
    expect(await repos.kv.get('live-drafts')).toBeUndefined();
  });
});

describe('cardio counts as workouts (This week minutes)', () => {
  it('kindOf: only cardio exercises make a walk or cardio workout', () => {
    expect(kindOf(['Brisk walk'])).toBe('walk');
    expect(kindOf(['Incline treadmill walk'])).toBe('walk');
    expect(kindOf(['Easy cycling'])).toBe('cardio');
    expect(kindOf(['Squat', 'Brisk walk'])).toBe('strength');
    expect(kindOf([])).toBe('strength');
  });
  it('cardioWorkout saves the done walk steps with their minutes, nothing else', () => {
    const t0 = new Date(2026, 10, 9, 17, 30).getTime();
    const w = cardioWorkout({ title: 'Easy walk', routineId: 'r', itemId: 'i', date: '2026-11-09', startedAt: t0, endedAt: t0 + 60000, steps: [{ title: 'Brisk walk', durationSec: 2100, done: true }, { title: 'Brisk walk', durationSec: 600, done: false }] });
    expect(w).toMatchObject({ kind: 'walk', durationMin: 35, startTime: '17:30', itemId: 'i' });
    expect(cardioWorkout({ title: 'x', date: '2026-11-09', startedAt: t0, endedAt: t0, steps: [{ title: 'Brisk walk', durationSec: 60, done: false }] })).toBeNull();
    expect(cardioWorkout({ title: 'x', date: '2026-11-09', startedAt: t0, endedAt: t0, steps: [{ title: 'Cleanser', done: true }] })).toBeNull();
  });
});

describe('timed exercises (holds)', () => {
  it('library seconds exercises are holds; old plank steps keep their seconds in reps', () => {
    expect(isTimedStep({ title: 'Plank' })).toBe(true);
    expect(isTimedStep({ title: 'Goblet squat' })).toBe(false);
    expect(isTimedStep({ title: 'Own hold', sets: 3, durationSec: 40 })).toBe(true);
    expect(holdSeconds({ title: 'Plank', reps: 30 })).toBe(30);
    expect(holdSeconds({ title: 'Plank', durationSec: 45, reps: 30 })).toBe(45);
    expect(holdSeconds({ title: 'Plank' })).toBe(33);
  });
  it('builds sets of seconds, remembers the time held, and saves seconds (no reps)', () => {
    const e = buildExercise({ title: 'Plank', sets: 2, durationSec: 40 }, undefined, 'x');
    expect(e.timed).toBe(true);
    expect(e.sets).toEqual([{ reps: 0, seconds: 40, done: false }, { reps: 0, seconds: 40, done: false }]);
    const again = buildExercise({ title: 'Plank', sets: 2, durationSec: 40 }, [{ reps: 0, seconds: 55 }], 'y');
    expect(again.sets.map((s) => s.seconds)).toEqual([55]);
    expect(buildExercise({ title: 'Plank' }, [{ reps: 30 }], 'z').sets[0].seconds).toBe(30); // an old log
    expect(withNewSet(e).sets[2]).toMatchObject({ seconds: 40, done: false });
    const w = toWorkout({ title: 't', date: '2026-11-09', startedAt: 0, endedAt: 60000, exercises: [{ ...e, sets: [{ reps: 0, seconds: 42, done: true }, { reps: 0, seconds: 40, done: false }] }] });
    expect(w.exercises[0].sets).toEqual([{ seconds: 42, done: true }, { seconds: 40, done: false }]);
    expect(lastSets([{ ...w, id: 'w', createdAt: '', updatedAt: '' } as unknown as Workout], 'Plank')).toEqual([{ reps: 10, weightKg: undefined, seconds: 42 }]);
    expect(liftText({ seconds: 42 })).toBe('42 s');
    expect(liftsLines(w, 'kg', 's')).toEqual([{ name: 'Plank', text: '1 × 42 s' }]);
  });
});
