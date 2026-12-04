import { useMemo } from 'react';
import { useLog } from '../../lib/log';
import type { CalendarItem, Routine, Workout } from '../../lib/db/entities.ts';
import { exerciseById } from '../../lib/fitness/library.ts';
import { STEPS_GOAL, lastDays, trendSeries, weekRange, weightPoints } from '../../lib/fitness.ts';
import { weekTotals } from '../../lib/fitness/stats.ts';
import { normalizeSteps } from '../../lib/live.ts';
import { addDays } from '../../lib/recurrence.ts';
import { weekStart, type Occurrence } from '../../lib/calendar.ts';
import { useCalendarItems, useRoutines } from '../calendar';
import { dayKey } from '../water/water.ts';

/** A routine that belongs to Fitness: a workout, or one with a cardio exercise (an easy walk). */
export const isFitnessRoutine = (r: Routine | undefined): boolean => !!r && (r.kind === 'workout' || r.steps.some((s) => exerciseById(s.exerciseRef)?.kind === 'cardio'));
export const isCardioRoutine = (r: Routine): boolean => r.kind !== 'workout' && r.steps.some((s) => exerciseById(s.exerciseRef)?.kind === 'cardio');

/** Exercises and sets of a routine (workout steps; a cardio routine has none). */
export function routineCounts(r: Routine): { exercises: number; sets: number; minutes?: number } {
  const steps = normalizeSteps(r.steps);
  if (r.kind !== 'workout') return { exercises: 0, sets: 0, minutes: r.defaultDurationMin ?? Math.round(steps.reduce((s, x) => s + (x.durationSec ?? 0), 0) / 60) };
  return { exercises: steps.length, sets: steps.reduce((s, x) => s + Math.max(1, x.sets ?? 3), 0) };
}

/**
 * The main routine list shows what the user made, plus recommended routines she scheduled or edited. Everything else recommended sits behind
 * "Recommended". Scheduling or editing promotes a routine by itself; unscheduling an unedited one sends it back.
 */
export function splitRoutines(routines: Routine[], onCalendar: Map<string, CalendarItem>): { main: Routine[]; recommended: Routine[] } {
  const main: Routine[] = [], recommended: Routine[] = [];
  for (const r of routines) (r.source !== 'wellbee' || r.edited || onCalendar.has(r.id) ? main : recommended).push(r);
  return { main, recommended };
}

export interface NextWorkout { routine: Routine; itemId?: string; date: string; time?: string }

export interface FitnessData {
  loading: boolean; today: string;
  /** Fitness routines, oldest first (the order they were made) */
  routines: Routine[]; onCalendar: Map<string, CalendarItem>;
  workouts: Workout[];
  next: NextWorkout | null;
  week: { count: number; minutes: number; from: string };
}

/** Everything the Fitness screens read: routines, the calendar, logged workouts, the next planned workout, this week's totals. */
export function useFitnessData(): FitnessData {
  const today = dayKey();
  const { routines: all, onCalendar, loading: rl } = useRoutines();
  const log = useLog('workouts');
  const { occurrences, loading: ol } = useCalendarItems({ from: today, to: addDays(today, 28) });
  return useMemo(() => {
    const routines = all.filter(isFitnessRoutine);
    const byId = new Map(routines.map((r) => [r.id, r]));
    const pending = occurrences.filter((o: Occurrence) => o.status === 'pending' && o.item.routineId && byId.has(o.item.routineId))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'));
    const pick = pending.find((o) => byId.get(o.item.routineId!)!.kind === 'workout') ?? pending[0];
    const first = routines.find((r) => r.kind === 'workout');
    const next: NextWorkout | null = pick ? { routine: byId.get(pick.item.routineId!)!, itemId: pick.itemId, date: pick.date, time: pick.time } : first ? { routine: first, date: today } : null;
    const { from, to } = weekRange(today);
    return { loading: rl || ol || log.loading, today, routines, onCalendar, workouts: log.items, next, week: { ...weekTotals(log.items, from, to), from: weekStart(today) } };
  }, [all, onCalendar, occurrences, log.items, log.loading, rl, ol, today]);
}

/** Steps on the selected day (defaults to today). */
export function useActivity(day?: string) {
  const days = useLog('activityLog');
  const today = day ?? dayKey();
  return useMemo(() => {
    const stepsToday = days.items.filter((d) => d.date === today).reduce((s, d) => s + (d.steps ?? 0), 0);
    return { today, stepsToday, stepsGoal: STEPS_GOAL };
  }, [days.items, today]);
}

export function useBody() {
  const log = useLog('bodyLog');
  const today = dayKey();
  return useMemo(() => {
    const series = trendSeries(weightPoints(log.items));
    const recent = lastDays(series, today, 90);
    return { series, latest: series[series.length - 1], today, loading: log.loading, window: recent.length >= 2 ? recent : series.slice(-30) };
  }, [log.items, log.loading, today]);
}
