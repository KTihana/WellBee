import type { Routine, RoutineStep, Workout, WorkoutExerciseSet } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { exerciseById, exerciseByName, exerciseName, type Exercise } from '../../lib/fitness/library.ts';
import type { DnaFitness } from '../../lib/fitness/plan.ts';
import { normalizeSteps } from '../../lib/live.ts';

/** One exercise of a routine as the rows show it. Shared by the new-routine screen and the cards on the Plan tab. */
export interface Row {
  id: string;
  title: string;
  exerciseRef?: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
  restSec?: number;
  durationMin?: number;
  durationSec?: number;
  distanceKm?: number;
  elevationM?: number;
  kcal?: number;
  avgHr?: number;
  maxHr?: number;
  mets?: number;
  /** the unit of reps */
  unit: 'reps' | 'sec' | 'min';
}

const CARDIO_RE = /\b(treadmill|traka|run|running|jog|jogging|tr[cč]anj|walk|walking|hodanj|bike|cycling|bicikl|elliptical|orbitrek|stair|stepper|rowing|rower|veslanj|swim|swimming|plivanj|cardio|kardio|spin|hiit|erg)\b/i;
export const isCardioName = (title: string): boolean => CARDIO_RE.test(title.trim());

export const unitOf = (e?: Exercise, title?: string): Row['unit'] =>
  (e?.kind === 'cardio' || (!e && !!title && isCardioName(title)) ? 'min' : e?.unit === 'sec' ? 'sec' : 'reps');
const mid = (r: [number, number]) => Math.round((r[0] + r[1]) / 2);

export function rowFromStep(s: RoutineStep): Row {
  const e = exerciseById(s.exerciseRef) ?? exerciseByName(s.title);
  const unit = unitOf(e, s.title);
  if (unit === 'min') {
    const sec = s.durationSec ?? 1200;
    return {
      id: s.id,
      title: s.title,
      exerciseRef: e?.id,
      unit,
      durationSec: Math.round(sec),
      durationMin: Math.round((sec / 60) * 10) / 10,
      ...(s.distanceM ? { distanceKm: Math.round((s.distanceM / 1000) * 100) / 100 } : {}),
      ...(s.elevationM ? { elevationM: Math.round(s.elevationM) } : {}),
      ...(s.kcal ? { kcal: Math.round(s.kcal) } : {}),
    };
  }
  // a hold keeps its seconds in `durationSec`; plain `reps` on an old plank step is read as seconds too
  return { id: s.id, title: s.title, exerciseRef: e?.id, unit, sets: s.sets, reps: unit === 'sec' ? (s.durationSec ?? s.reps) : s.reps, weightKg: s.weightKg, restSec: s.restSec };
}
export const stepFromRow = (r: Row): RoutineStep => (r.unit === 'min'
  ? {
    id: r.id,
    title: r.title,
    ...(r.exerciseRef ? { exerciseRef: r.exerciseRef } : {}),
    durationSec: r.durationSec ?? Math.round((r.durationMin ?? 20) * 60),
    ...(r.distanceKm ? { distanceM: Math.round(r.distanceKm * 1000) } : {}),
    ...(r.elevationM ? { elevationM: Math.round(r.elevationM) } : {}),
    ...(r.kcal ? { kcal: Math.round(r.kcal) } : {}),
  }
  : r.unit === 'sec'
    ? { id: r.id, title: r.title, ...(r.exerciseRef ? { exerciseRef: r.exerciseRef } : {}), sets: r.sets ?? 3, durationSec: r.reps ?? 30, restSec: r.restSec ?? 60 }
  : { id: r.id, title: r.title, ...(r.exerciseRef ? { exerciseRef: r.exerciseRef } : {}), sets: r.sets ?? 3, reps: r.reps ?? 10, ...(r.weightKg ? { weightKg: r.weightKg } : {}), restSec: r.restSec ?? 90 });

export const rowsOf = (r: Routine): Row[] => normalizeSteps(r.steps).map(rowFromStep);

/** A new row with the usual sets, reps and rest: what she did last time, else the DNA rep range, else the middle of the exercise's range. */
export function makeRow(o: { e?: Exercise; custom?: string; lang: string; last?: { reps?: number; weightKg?: number }[]; dna?: DnaFitness | null }): Row | undefined {
  const { e, last } = o;
  const title = e ? exerciseName(e, o.lang) : (o.custom ?? '').trim();
  if (!title) return undefined;
  const unit = unitOf(e, title);
  if (unit === 'min') return { id: newId(), title, exerciseRef: e?.id, unit, durationMin: 20 };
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


export interface RowStatus { setsDone: number; setsPlanned: number; done: boolean; loggedSets: WorkoutExerciseSet[] }
export const sameEx = (r: Pick<Row, 'title' | 'exerciseRef'>, e: Workout['exercises'][number]) => (r.exerciseRef && e.exerciseRef ? r.exerciseRef === e.exerciseRef : false) || e.name.trim().toLowerCase() === r.title.trim().toLowerCase();

/** For one routine on one day: per exercise, how many sets were logged as done (all workouts of that routine on that day count). An exercise is done with at least one set. */
export function dayStatus(rows: Row[], workouts: Workout[], routineId: string, day: string): Map<string, RowStatus> {
  const mine = workouts
    .filter((w) => !w.deletedAt && w.routineId === routineId && w.date === day)
    .sort((a, b) => (a.startedAt ?? a.createdAt ?? '').localeCompare(b.startedAt ?? b.createdAt ?? ''));
  return new Map(rows.map((r) => {
    const loggedSets: WorkoutExerciseSet[] = [];
    for (const w of mine) {
      for (const e of w.exercises) {
        if (!sameEx(r, e)) continue;
        for (const s of e.sets) if (s.done) loggedSets.push(s);
      }
    }
    return [r.id, { setsDone: loggedSets.length, setsPlanned: r.unit === 'min' ? 1 : r.sets ?? 3, done: loggedSets.length > 0, loggedSets }];
  }));
}
export const doneCount = (st: Map<string, RowStatus>): number => [...st.values()].filter((s) => s.done).length;

/** Compute average pace (min:sec / km) and speed (km/h) from seconds and distance in meters. */
export function cardioPaceSpeed(seconds?: number, distanceM?: number): { pace: string; speedKmh: number } | null {
  if (!seconds || seconds <= 0 || !distanceM || distanceM <= 0) return null;
  const km = distanceM / 1000;
  const speedKmh = Math.round((km / (seconds / 3600)) * 10) / 10;
  const secPerKm = Math.round(seconds / km);
  const pace = `${Math.floor(secPerKm / 60)}:${String(secPerKm % 60).padStart(2, '0')}`;
  return { pace, speedKmh };
}

/** Compact summary of actual logged sets today (e.g. "4 × 10 · 70–80 kg", "16 min · 1.05 km · 136 kcal"). */
export function loggedSummary(r: Row, sets: WorkoutExerciseSet[]): string {
  if (!sets.length) return '';
  if (r.unit === 'min') {
    const s = sets[sets.length - 1];
    const parts: string[] = [];
    if (s.seconds) {
      const m = Math.floor(s.seconds / 60);
      const sec = s.seconds % 60;
      parts.push(sec ? `${m}:${String(sec).padStart(2, '0')}` : `${m} min`);
    } else if (r.durationMin) parts.push(`${r.durationMin} min`);
    if (s.distanceM) parts.push(`${(Math.round((s.distanceM / 1000) * 100) / 100)} km`);
    if (s.kcal) parts.push(`${Math.round(s.kcal)} kcal`);
    return parts.join(' · ') || `${r.durationMin ?? 20} min`;
  }
  if (r.unit === 'sec') {
    const secs = sets.map((s) => s.seconds ?? 0);
    const same = secs.every((v) => v === secs[0]);
    return same ? `${sets.length} × ${secs[0]} s` : `${sets.length} × ${Math.min(...secs)}–${Math.max(...secs)} s`;
  }
  const weights = sets.map((s) => s.weightKg).filter((w): w is number => w != null && w > 0);
  const reps = sets.map((s) => s.reps ?? 0);
  const sameReps = reps.every((v) => v === reps[0]);
  const head = sameReps ? `${sets.length} × ${reps[0]}` : `${sets.length} sets`;
  if (!weights.length) return head;
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const wText = minW === maxW ? `${maxW} kg` : `${minW}–${maxW} kg`;
  return `${head} · ${wText}`;
}

/** The sets a one-tap tick logs: every planned set as done, with the planned reps / weight / seconds / cardio stats. */
export function setsForTick(r: Row): WorkoutExerciseSet[] {
  if (r.unit === 'min') {
    return [{
      seconds: r.durationSec ?? Math.round((r.durationMin ?? 20) * 60),
      ...(r.distanceKm ? { distanceM: Math.round(r.distanceKm * 1000) } : {}),
      ...(r.elevationM ? { elevationM: Math.round(r.elevationM) } : {}),
      ...(r.kcal ? { kcal: Math.round(r.kcal) } : {}),
      ...(r.avgHr ? { avgHr: Math.round(r.avgHr) } : {}),
      ...(r.maxHr ? { maxHr: Math.round(r.maxHr) } : {}),
      ...(r.mets ? { mets: r.mets } : {}),
      done: true,
    }];
  }
  const n = r.sets ?? 3;
  return Array.from({ length: n }, () => (r.unit === 'sec' ? { seconds: r.reps ?? 30, done: true } : { reps: r.reps ?? 10, ...(r.weightKg ? { weightKg: r.weightKg } : {}), done: true }));
}

export type TickAction =
  | { kind: 'create'; data: Omit<Workout, 'id' | 'createdAt' | 'updatedAt'> }
  | { kind: 'update'; id: string; exercises: Workout['exercises']; kcalBurned?: number; durationMin?: number }
  | { kind: 'remove'; id: string }
  | { kind: 'none' };

/**
 * One-tap log from a routine card (no guided workout): updates the day's workout for this routine (reusing an existing one for the same routine+day so duplicates are never spawned).
 */
export function tickAction(o: { routine: Pick<Routine, 'id' | 'name'>; row: Row; day: string; on: boolean; workouts: Workout[]; title?: string }): TickAction {
  const mine = o.workouts.filter((w) => !w.deletedAt && w.routineId === o.routine.id && w.date === o.day);
  const target = mine.find((w) => !!w.itemId) ?? mine[0];
  const entry = { name: o.row.title, ...(o.row.exerciseRef ? { exerciseRef: o.row.exerciseRef } : {}), ...(o.row.restSec ? { restSec: o.row.restSec } : {}), sets: setsForTick(o.row) };
  if (o.on) {
    const cardioMin = o.row.unit === 'min' ? Math.round(o.row.durationMin ?? 20) : 0;
    const cardioKcal = o.row.unit === 'min' && o.row.kcal ? Math.round(o.row.kcal) : undefined;
    if (!target) {
      return {
        kind: 'create',
        data: {
          date: o.day,
          durationMin: cardioMin,
          kind: o.row.unit === 'min' ? 'cardio' : 'strength',
          title: o.title ?? o.routine.name,
          routineId: o.routine.id,
          ...(cardioKcal ? { kcalBurned: cardioKcal } : {}),
          exercises: [entry],
        },
      };
    }
    const nextEx = [...target.exercises.filter((e) => !sameEx(o.row, e)), entry];
    const totalKcal = nextEx.reduce((sum, e) => sum + e.sets.reduce((a, s) => a + (s.done ? (s.kcal ?? 0) : 0), 0), 0);
    return {
      kind: 'update',
      id: target.id,
      exercises: nextEx,
      ...(totalKcal > 0 ? { kcalBurned: totalKcal } : {}),
      ...(cardioMin > 0 && target.durationMin === 0 ? { durationMin: cardioMin } : {}),
    };
  }
  if (!target) return { kind: 'none' };
  const rest = target.exercises.filter((e) => !sameEx(o.row, e));
  if (rest.length === target.exercises.length) return { kind: 'none' };
  return rest.length ? { kind: 'update', id: target.id, exercises: rest } : { kind: 'remove', id: target.id };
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
