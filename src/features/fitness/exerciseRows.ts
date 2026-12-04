import type { Routine, RoutineStep, Workout, WorkoutExerciseSet } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { exerciseById, exerciseByName, exerciseName, type Exercise } from '../../lib/fitness/library.ts';
import type { DnaFitness } from '../../lib/fitness/plan.ts';
import { normalizeSteps } from '../../lib/live.ts';

/** One exercise of a routine as the rows show it. Shared by the new-routine screen and the cards on the Plan tab. */
export interface Row { id: string; title: string; exerciseRef?: string; sets?: number; reps?: number; weightKg?: number; restSec?: number; durationMin?: number; /** the unit of reps */ unit: 'reps' | 'sec' | 'min' }

export const unitOf = (e?: Exercise): Row['unit'] => (e?.kind === 'cardio' ? 'min' : e?.unit === 'sec' ? 'sec' : 'reps');
const mid = (r: [number, number]) => Math.round((r[0] + r[1]) / 2);

export function rowFromStep(s: RoutineStep): Row {
  const e = exerciseById(s.exerciseRef) ?? exerciseByName(s.title);
  const unit = unitOf(e);
  if (unit === 'min') return { id: s.id, title: s.title, exerciseRef: e?.id, unit, durationMin: Math.round((s.durationSec ?? 1800) / 60) };
  // a hold keeps its seconds in `durationSec`; plain `reps` on an old plank step is read as seconds too
  return { id: s.id, title: s.title, exerciseRef: e?.id, unit, sets: s.sets, reps: unit === 'sec' ? (s.durationSec ?? s.reps) : s.reps, weightKg: s.weightKg, restSec: s.restSec };
}
export const stepFromRow = (r: Row): RoutineStep => (r.unit === 'min'
  ? { id: r.id, title: r.title, ...(r.exerciseRef ? { exerciseRef: r.exerciseRef } : {}), durationSec: (r.durationMin ?? 30) * 60 }
  : r.unit === 'sec'
    ? { id: r.id, title: r.title, ...(r.exerciseRef ? { exerciseRef: r.exerciseRef } : {}), sets: r.sets ?? 3, durationSec: r.reps ?? 30, restSec: r.restSec ?? 60 }
  : { id: r.id, title: r.title, ...(r.exerciseRef ? { exerciseRef: r.exerciseRef } : {}), sets: r.sets ?? 3, reps: r.reps ?? 10, ...(r.weightKg ? { weightKg: r.weightKg } : {}), restSec: r.restSec ?? 90 });

export const rowsOf = (r: Routine): Row[] => normalizeSteps(r.steps).map(rowFromStep);

/** A new row with the usual sets, reps and rest: what she did last time, else the DNA rep range, else the middle of the exercise's range. */
export function makeRow(o: { e?: Exercise; custom?: string; lang: string; last?: { reps?: number; weightKg?: number }[]; dna?: DnaFitness | null }): Row | undefined {
  const { e, last } = o;
  const title = e ? exerciseName(e, o.lang) : (o.custom ?? '').trim();
  if (!title) return undefined;
  const unit = unitOf(e);
  if (unit === 'min') return { id: newId(), title, exerciseRef: e?.id, unit, durationMin: 30 };
  const rep = o.dna?.repRange && e && ['squat', 'hinge', 'lunge', 'push', 'pull'].includes(e.pattern) ? Math.round((o.dna.repRange.min + o.dna.repRange.max) / 2) : e ? mid(e.reps) : 10;
  return { id: newId(), title, exerciseRef: e?.id, unit, sets: last?.length || 3, reps: last?.[0]?.reps ?? rep, weightKg: last?.[0]?.weightKg, restSec: e?.restSec ?? 90 };
}

/** What a save writes for these rows: the steps, the routine kind and its length. */
export function routineFromRows(rows: Row[]): Pick<Routine, 'steps' | 'kind' | 'defaultDurationMin'> {
  const steps = rows.filter((r) => r.title.trim()).map(stepFromRow);
  const kind = steps.length && rows.every((r) => r.unit === 'min') ? 'custom' as const : 'workout' as const;
  const minutes = kind === 'workout' ? Math.max(10, Math.round(steps.reduce((s, x) => s + ((x.sets ?? 3) * (40 + (x.restSec ?? 90))) / 60, 0))) : rows.reduce((s, r) => s + (r.durationMin ?? 0), 0) || undefined;
  return { steps, kind, defaultDurationMin: minutes };
}

/** The patch for editing a saved routine. A ready-made one (source 'wellbee') is marked edited, so it is hers from then on (it moves up from "Recommended" and the old-name tidy skips it). */
export const editPatch = (base: Routine, patch: Partial<Routine>): Partial<Routine> => ({ ...patch, ...(base.source === 'wellbee' ? { edited: true } : {}) });

/** Rows in the order of `ids`; ids not in the list keep their place at the end, unknown ids are ignored. */
export const reorderRows = (rows: Row[], ids: readonly string[]): Row[] => {
  const by = new Map(rows.map((r) => [r.id, r]));
  const out = ids.map((i) => by.get(i)).filter((r): r is Row => !!r);
  return [...out, ...rows.filter((r) => !ids.includes(r.id))];
};

/* ---------- done / not done per day ---------- */


export interface RowStatus { setsDone: number; setsPlanned: number; done: boolean }
const sameEx = (r: Pick<Row, 'title' | 'exerciseRef'>, e: Workout['exercises'][number]) => (r.exerciseRef && e.exerciseRef ? r.exerciseRef === e.exerciseRef : false) || e.name.trim().toLowerCase() === r.title.trim().toLowerCase();

/** For one routine on one day: per exercise, how many sets were logged as done (all workouts of that routine on that day count). An exercise is done with at least one set. */
export function dayStatus(rows: Row[], workouts: Workout[], routineId: string, day: string): Map<string, RowStatus> {
  const mine = workouts.filter((w) => !w.deletedAt && w.routineId === routineId && w.date === day);
  return new Map(rows.map((r) => {
    const setsDone = mine.reduce((n, w) => n + w.exercises.filter((e) => sameEx(r, e)).reduce((m, e) => m + e.sets.filter((s) => s.done).length, 0), 0);
    return [r.id, { setsDone, setsPlanned: r.unit === 'min' ? 1 : r.sets ?? 3, done: setsDone > 0 }];
  }));
}
export const doneCount = (st: Map<string, RowStatus>): number => [...st.values()].filter((s) => s.done).length;

/** The sets a one-tap tick logs: every planned set as done, with the planned reps / weight / seconds. */
export function setsForTick(r: Row): WorkoutExerciseSet[] {
  if (r.unit === 'min') return [{ seconds: (r.durationMin ?? 30) * 60, done: true }];
  const n = r.sets ?? 3;
  return Array.from({ length: n }, () => (r.unit === 'sec' ? { seconds: r.reps ?? 30, done: true } : { reps: r.reps ?? 10, ...(r.weightKg ? { weightKg: r.weightKg } : {}), done: true }));
}

export type TickAction =
  | { kind: 'create'; data: Omit<Workout, 'id' | 'createdAt' | 'updatedAt'> }
  | { kind: 'update'; id: string; exercises: Workout['exercises'] }
  | { kind: 'remove'; id: string }
  | { kind: 'none' };

/**
 * One-tap log from a routine card (no guided workout): the day's own "quick" workout for this routine (no calendar item) gets or loses this exercise.
 * Other days and workouts finished in the guided mode are never touched; a day always has its own record, so earlier days are never overwritten.
 */
export function tickAction(o: { routine: Pick<Routine, 'id' | 'name'>; row: Row; day: string; on: boolean; workouts: Workout[]; title?: string }): TickAction {
  const quick = o.workouts.find((w) => !w.deletedAt && w.routineId === o.routine.id && w.date === o.day && !w.itemId);
  const entry = { name: o.row.title, ...(o.row.exerciseRef ? { exerciseRef: o.row.exerciseRef } : {}), ...(o.row.restSec ? { restSec: o.row.restSec } : {}), sets: setsForTick(o.row) };
  if (o.on) {
    if (!quick) return { kind: 'create', data: { date: o.day, durationMin: 0, kind: 'strength', title: o.title ?? o.routine.name, routineId: o.routine.id, exercises: [entry] } };
    return { kind: 'update', id: quick.id, exercises: [...quick.exercises.filter((e) => !sameEx(o.row, e)), entry] };
  }
  if (!quick) return { kind: 'none' };
  const rest = quick.exercises.filter((e) => !sameEx(o.row, e));
  if (rest.length === quick.exercises.length) return { kind: 'none' };
  return rest.length ? { kind: 'update', id: quick.id, exercises: rest } : { kind: 'remove', id: quick.id };
}

/* ---------- this week on a routine card ---------- */

/** Share of exercises done, 0 to 100 (the same count as "Today: 4 of 6 done"). */
export const donePct = (done: number, total: number): number => (total > 0 ? Math.round((Math.min(done, total) / total) * 100) : 0);

export interface WeekBar { day: string; done: number; total: number; /** null: nothing planned and nothing done that day (an empty track, not a zero) */ pct: number | null }
export interface RoutinePlan { id: string; rows: Row[]; /** weekdays it is scheduled on (1 = Monday), 'all', or null when not on the calendar by weekday */ plannedDays: readonly number[] | 'all' | null }

/** Seven bars Mon..Sun for "This week": per day, exercises done against the exercises planned (routines scheduled that weekday, plus any routine she did something of that day). Same count as "Today: 4 of 6 done". */
export function weekBars(o: { routines: RoutinePlan[]; workouts: Workout[]; weekFrom: string; dayAt: (from: string, i: number) => string }): WeekBar[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = o.dayAt(o.weekFrom, i);
    let done = 0, total = 0, any = false;
    for (const r of o.routines) {
      const d = doneCount(dayStatus(r.rows, o.workouts, r.id, day));
      const planned = r.plannedDays === 'all' || (!!r.plannedDays && r.plannedDays.includes(i + 1));
      if (planned || d > 0) { done += d; total += r.rows.length; any = true; }
    }
    return { day, done, total, pct: any ? donePct(done, total) : null };
  });
}
