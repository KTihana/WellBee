/** Pure logic for live routine mode (workout sessions, step-by-step, rest timer). No React, no storage. */
import type { DateKey, ID, Routine, RoutineKind, RoutineStep, Workout } from './db/entities.ts';
import { exerciseById, exerciseByName } from './fitness/library.ts';

export const DEFAULT_SETS = 3;
export const DEFAULT_REPS = 10;
export const DEFAULT_REST_SEC = 90;
export const REST_STEP_SEC = 15;
const MIN_REST_SEC = 15;
const MAX_REST_SEC = 600;

/* ---------- steps (old plain text stays valid) ---------- */

/** Reads any stored step (also a bare string or a step with `durationMin`) as a current RoutineStep. Never throws. */
export function normalizeStep(raw: unknown, fallbackId: () => ID = () => 'step'): RoutineStep {
  if (typeof raw === 'string') return { id: fallbackId(), title: raw.trim() };
  const r = (raw ?? {}) as Partial<RoutineStep>;
  const step: RoutineStep = { ...r, id: r.id || fallbackId(), title: String(r.title ?? '').trim() };
  if (step.durationSec == null && typeof r.durationMin === 'number' && r.durationMin > 0) step.durationSec = Math.round(r.durationMin * 60);
  return step;
}
export const normalizeSteps = (raw: unknown, fallbackId?: () => ID): RoutineStep[] =>
  (Array.isArray(raw) ? raw : []).map((s) => normalizeStep(s, fallbackId)).filter((s) => s.title);

export type StepKind = 'exercise' | 'timed' | 'plain';
/** In a workout routine every step is an exercise (plain text gets 3 x 10). Elsewhere: timed if it has a duration, else plain. */
export function stepKind(step: RoutineStep, routine: RoutineKind): StepKind {
  if (routine === 'workout' || step.sets != null) return 'exercise';
  return step.durationSec ? 'timed' : 'plain';
}
/** A routine can run live when it has at least one step. */
export const canGoLive = (r: Pick<Routine, 'steps'> | undefined): boolean => !!r && normalizeSteps(r.steps).length > 0;

/* ---------- workout ---------- */

/** A set is reps (and kg), a timed hold (seconds), or a cardio session (seconds + distance/elevation/kcal/HR/METs). */
export interface LiveSet { reps: number; weightKg?: number; seconds?: number; distanceM?: number; elevationM?: number; kcal?: number; avgHr?: number; maxHr?: number; mets?: number; done: boolean }
export interface LiveExercise { /** a hold (plank): sets count seconds, not reps */ timed?: boolean; /** cardio machine (treadmill, cycling, walk): time, distance, climbed, calories */ cardio?: boolean; /** the routine step's planned reps (the progress coach uses them as the top of the rep range) */ plannedReps?: number; id: ID; /** the routine step it came from (absent for exercises added today) */ stepId?: ID; name: string; sets: LiveSet[]; restSec: number }
export type LastLift = { reps: number; weightKg?: number; seconds?: number; distanceM?: number; elevationM?: number; kcal?: number }[];

const LIVE_CARDIO_RE = /\b(treadmill|traka|run|running|jog|jogging|tr[cč]anj|walk|walking|hodanj|bike|cycling|bicikl|elliptical|orbitrek|stair|stepper|rowing|rower|veslanj|swim|swimming|plivanj|cardio|kardio|spin|hiit|erg)\b/i;

export function isCardioStep(step: { title: string; exerciseRef?: string; sets?: number }): boolean {
  const lib = exerciseById(step.exerciseRef) ?? exerciseByName(step.title);
  if (lib) return lib.kind === 'cardio';
  return step.sets == null && LIVE_CARDIO_RE.test(step.title.trim()) || LIVE_CARDIO_RE.test(step.title.trim());
}

/** Default hold in seconds when a timed exercise has no number yet. */
export const DEFAULT_HOLD_SEC = 30;

/**
 * Is this step a hold? Yes for library exercises counted in seconds (plank), or a workout step that has sets and a `durationSec`.
 * Old plank steps saved the seconds in `reps`; `holdSeconds` reads both, so nothing needs migrating.
 */
export function isTimedStep(step: { title: string; exerciseRef?: string; sets?: number; durationSec?: number }): boolean {
  const lib = exerciseById(step.exerciseRef) ?? exerciseByName(step.title);
  return lib ? lib.unit === 'sec' && lib.kind === 'strength' : step.sets != null && !!step.durationSec;
}
export const holdSeconds = (step: { title: string; exerciseRef?: string; durationSec?: number; reps?: number }): number => {
  const lib = exerciseById(step.exerciseRef) ?? exerciseByName(step.title);
  return Math.max(5, Math.round(step.durationSec ?? step.reps ?? (lib ? (lib.reps[0] + lib.reps[1]) / 2 : DEFAULT_HOLD_SEC)));
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The sets of the most recent saved session (before `beforeDate` when given, else any) that did this exercise. Only done sets count. */
export function lastSets(workouts: Workout[], name: string, beforeDate?: DateKey): LastLift | undefined {
  const sorted = workouts.filter((w) => !w.deletedAt && (!beforeDate || w.date < beforeDate))
    .sort((a, b) => (b.date + (b.startedAt ?? '')).localeCompare(a.date + (a.startedAt ?? '')));
  for (const w of sorted) {
    const ex = w.exercises.find((e) => sameName(e.name, name));
    const done = ex?.sets.filter((s) => s.done && (s.reps != null || s.seconds != null)) ?? [];
    if (done.length) return done.map((s) => ({ reps: s.reps ?? DEFAULT_REPS, weightKg: s.weightKg, ...(s.seconds != null ? { seconds: s.seconds } : {}), ...(s.distanceM != null ? { distanceM: s.distanceM } : {}), ...(s.elevationM != null ? { elevationM: s.elevationM } : {}), ...(s.kcal != null ? { kcal: s.kcal } : {}) }));
  }
  return undefined;
}

/** Smart default: same number of sets, reps and kg as last time; otherwise the routine's numbers (3 x 10). Cardio gets 1 cardio session row. */
export function buildExercise(step: { id?: ID; title: string; exerciseRef?: string; sets?: number; reps?: number; weightKg?: number; restSec?: number; durationSec?: number; distanceM?: number; elevationM?: number; kcal?: number }, last: LastLift | undefined, id: ID): LiveExercise {
  if (isCardioStep(step)) {
    const l = last?.[0];
    return {
      id,
      stepId: step.id,
      name: step.title,
      cardio: true,
      restSec: 0,
      sets: [{
        reps: 0,
        seconds: l?.seconds ?? step.durationSec ?? 1200,
        ...(l?.distanceM != null ? { distanceM: l.distanceM } : step.distanceM != null ? { distanceM: step.distanceM } : {}),
        ...(l?.elevationM != null ? { elevationM: l.elevationM } : step.elevationM != null ? { elevationM: step.elevationM } : {}),
        ...(l?.kcal != null ? { kcal: l.kcal } : step.kcal != null ? { kcal: step.kcal } : {}),
        done: false,
      }],
    };
  }
  const base = Math.max(1, Math.round(step.sets ?? DEFAULT_SETS));
  const n = last?.length ?? base;
  const timed = isTimedStep(step);
  if (timed) {
    // same seconds as last time (an old log kept them in `reps`), otherwise the plan's number or the library default
    const sets: LiveSet[] = Array.from({ length: n }, (_, i) => {
      const l = last ? (last[i] ?? last[last.length - 1]) : undefined;
      return { reps: 0, seconds: l ? Math.max(1, l.seconds ?? l.reps) : holdSeconds(step), done: false };
    });
    return { id, stepId: step.id, name: step.title, timed: true, sets, restSec: clampRest(step.restSec ?? DEFAULT_REST_SEC) };
  }
  const sets: LiveSet[] = Array.from({ length: n }, (_, i) => {
    const l = last ? (last[i] ?? last[last.length - 1]) : undefined;
    const weightKg = l ? l.weightKg : step.weightKg;
    return { reps: l ? l.reps : Math.max(1, Math.round(step.reps ?? DEFAULT_REPS)), ...(weightKg != null ? { weightKg } : {}), done: false };
  });
  return { id, stepId: step.id, name: step.title, ...(step.reps != null ? { plannedReps: Math.round(step.reps) } : {}), sets, restSec: clampRest(step.restSec ?? DEFAULT_REST_SEC) };
}

export const clampRest = (s: number): number => Math.min(MAX_REST_SEC, Math.max(MIN_REST_SEC, Math.round(s)));

/** A new set copies the previous one (the usual next set). */
export const withNewSet = (e: LiveExercise): LiveExercise => {
  const prev = e.sets[e.sets.length - 1];
  return { ...e, sets: [...e.sets, { reps: prev?.reps ?? (e.timed ? 0 : DEFAULT_REPS), ...(prev?.seconds != null ? { seconds: prev.seconds } : e.timed ? { seconds: DEFAULT_HOLD_SEC } : {}), ...(prev?.weightKg != null ? { weightKg: prev.weightKg } : {}), done: false }] };
};

/** "10 x 40 kg" (or "10 reps" without weight). `x` is the multiplication sign. */
export function liftText(s: { reps?: number; weightKg?: number; seconds?: number }, kg = 'kg', sec = 's'): string {
  if (s.seconds != null) return `${s.seconds} ${sec}`;
  const reps = s.reps ?? 0;
  return s.weightKg ? `${reps} × ${trimNum(s.weightKg)} ${kg}` : `${reps}`;
}
export const trimNum = (n: number): string => String(Math.round(n * 100) / 100);

/** The exercise to show first: the first one that still has an undone set (else the last one). */
export function currentExercise(exs: LiveExercise[]): number {
  const i = exs.findIndex((e) => e.sets.some((s) => !s.done));
  return i === -1 ? Math.max(0, exs.length - 1) : i;
}

export interface Summary { setsDone: number; setsTotal: number; volumeKg: number; durationMin: number; exercisesDone: number }
export function summarize(exs: LiveExercise[], startedAt: number, endedAt: number): Summary {
  let setsDone = 0, setsTotal = 0, volumeKg = 0, exercisesDone = 0;
  for (const e of exs) {
    const d = e.sets.filter((s) => s.done);
    setsTotal += e.sets.length; setsDone += d.length;
    if (d.length) exercisesDone++;
    for (const s of d) volumeKg += s.reps * (s.weightKg ?? 0);
  }
  return { setsDone, setsTotal, volumeKg: Math.round(volumeKg), durationMin: Math.max(1, Math.round((endedAt - startedAt) / 60000)), exercisesDone };
}

/** Walks and other cardio count as workouts (This week, Recent), so a workout of only cardio exercises is saved as 'walk' / 'cardio', not 'strength'. */
export function kindOf(names: string[]): Workout['kind'] {
  const lib = names.map((n) => exerciseByName(n));
  if (!lib.length || lib.some((e) => e?.kind !== 'cardio')) return 'strength';
  return lib.every((e) => e!.id === 'brisk-walk' || e!.id === 'incline-walk') ? 'walk' : 'cardio';
}

/**
 * A finished step-by-step session (a walk, easy cycling) as a Workout, so its minutes count in This week. Only done steps that are library
 * cardio count; their planned minutes are the duration. null when nothing like that was done (then nothing is saved).
 */
export function cardioWorkout(o: { title: string; routineId?: ID; itemId?: ID; date: DateKey; steps: { title: string; durationSec?: number; done: boolean }[]; startedAt: number; endedAt: number }): Omit<Workout, 'id' | 'createdAt' | 'updatedAt'> | null {
  const done = o.steps.filter((s) => s.done && exerciseByName(s.title)?.kind === 'cardio');
  if (!done.length) return null;
  const min = Math.max(1, Math.round(done.reduce((a, s) => a + (s.durationSec ?? 0), 0) / 60) || Math.round((o.endedAt - o.startedAt) / 60000));
  const start = new Date(o.startedAt);
  return {
    date: o.date, startTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`, durationMin: min,
    kind: kindOf(done.map((s) => s.title)), title: o.title, routineId: o.routineId, itemId: o.itemId, startedAt: start.toISOString(), endedAt: new Date(o.endedAt).toISOString(),
    exercises: done.map((s) => ({ name: s.title, exerciseRef: exerciseByName(s.title)?.id, sets: [{ seconds: s.durationSec, done: true }] })),
  };
}

/** The saved record. Exercises without a done set are left out; sets keep reps/weight/cardio/done. */
export function toWorkout(o: { title: string; routineId?: ID; itemId?: ID; date: DateKey; exercises: LiveExercise[]; startedAt: number; endedAt: number }): Omit<Workout, 'id' | 'createdAt' | 'updatedAt'> {
  const exercises = o.exercises.filter((e) => e.sets.some((s) => s.done))
    .map((e) => ({
      name: e.name,
      restSec: e.restSec,
      sets: e.sets.map((s) => (e.cardio
        ? {
          seconds: s.seconds ?? 1200,
          ...(s.distanceM != null ? { distanceM: s.distanceM } : {}),
          ...(s.elevationM != null ? { elevationM: s.elevationM } : {}),
          ...(s.kcal != null ? { kcal: s.kcal } : {}),
          ...(s.avgHr != null ? { avgHr: s.avgHr } : {}),
          ...(s.maxHr != null ? { maxHr: s.maxHr } : {}),
          ...(s.mets != null ? { mets: s.mets } : {}),
          done: s.done,
        }
        : e.timed
          ? { seconds: s.seconds ?? DEFAULT_HOLD_SEC, done: s.done }
          : { reps: s.reps, ...(s.weightKg != null ? { weightKg: s.weightKg } : {}), done: s.done })),
    }));
  const cardioKcal = exercises.reduce((sum, e) => sum + e.sets.reduce((a, s) => a + (s.done && 'kcal' in s && s.kcal ? s.kcal : 0), 0), 0);
  const start = new Date(o.startedAt);
  return {
    date: o.date, startTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
    durationMin: summarize(o.exercises, o.startedAt, o.endedAt).durationMin, kind: kindOf(exercises.map((e) => e.name)), title: o.title, routineId: o.routineId, itemId: o.itemId,
    ...(cardioKcal > 0 ? { kcalBurned: Math.round(cardioKcal) } : {}),
    startedAt: start.toISOString(), endedAt: new Date(o.endedAt).toISOString(), exercises,
  };
}

/** One line per exercise for the detail sheet: "Squat: 3 x 10 x 40 kg" (done sets only; equal sets are grouped; cardio shows time/distance/elevation/kcal). */
export function liftsLines(w: Pick<Workout, 'exercises'>, kg = 'kg', sec = 's'): { name: string; text: string }[] {
  return w.exercises.map((e) => {
    const done = e.sets.filter((s) => s.done);
    if (!done.length) return null;
    const first = done[0];
    if (first.distanceM != null || first.elevationM != null || first.kcal != null || (first.seconds != null && first.seconds >= 300 && first.reps == null)) {
      const parts: string[] = [];
      if (first.seconds) {
        const m = Math.floor(first.seconds / 60);
        const rem = first.seconds % 60;
        parts.push(rem ? `${m}:${String(rem).padStart(2, '0')}` : `${m} min`);
      }
      if (first.distanceM) parts.push(`${Math.round((first.distanceM / 1000) * 100) / 100} km`);
      if (first.elevationM) parts.push(`${Math.round(first.elevationM)} m`);
      if (first.kcal) parts.push(`${Math.round(first.kcal)} kcal`);
      return { name: e.name, text: parts.join(' · ') };
    }
    const same = done.every((s) => s.reps === done[0].reps && s.weightKg === done[0].weightKg && s.seconds === done[0].seconds);
    const text = same ? `${done.length} × ${liftText(done[0], kg, sec)}` : done.map((s) => liftText(s, kg, sec)).join(', ');
    return { name: e.name, text };
  }).filter((x): x is { name: string; text: string } => !!x);
}

/* ---------- rest / step timer (timestamp based: no interval counting, survives screen changes) ---------- */

export interface Timer { endsAt: number; totalSec: number }
export const startTimer = (now: number, sec: number): Timer => ({ endsAt: now + sec * 1000, totalSec: sec });
/** Whole seconds left (rounded up, so "0:00" only shows when really over). */
export const timerLeft = (t: Timer, now: number): number => Math.max(0, Math.ceil((t.endsAt - now) / 1000));
export const timerOver = (t: Timer, now: number): boolean => now >= t.endsAt;
/** Longer or shorter by `deltaSec`; never below 5 s left while running. The bar total follows. */
export function adjustTimer(t: Timer, deltaSec: number, now: number): Timer {
  const left = Math.max(5, timerLeft(t, now) + deltaSec);
  const elapsed = Math.max(0, t.totalSec - timerLeft(t, now));
  return { endsAt: now + left * 1000, totalSec: elapsed + left };
}
/** 0..1 for the bar. */
export const timerFraction = (t: Timer, now: number): number => (t.totalSec <= 0 ? 1 : Math.min(1, Math.max(0, 1 - (t.endsAt - now) / (t.totalSec * 1000))));
export function mmss(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
