import { useMemo } from 'react';
import type { DateKey } from '../../lib/db/entities.ts';
import { logService, useLog } from '../../lib/log';
import { useCalendarItems } from '../calendar/hooks.ts';
import { buildWeek, doneDays, type DayModel } from './dayModel.ts';
import type { FitnessData } from './hooks.ts';
import { weekDays } from './weekPlan.ts';

/** The weekly goal (kept in the encrypted kv store, silent), like Meditate's. Unset: the workouts planned this week. */
function useGoal(planned: number): [number, (n: number) => void] {
  const kv = useLog('kv');
  const id = 'pref:fitnessGoal';
  const row = kv.items.find((r) => r.id === id && !r.deletedAt);
  const stored = row ? Number(row.value) : NaN;
  const goal = Number.isFinite(stored) ? stored : Math.min(7, planned);
  const set = (n: number) => { const v = String(Math.max(0, Math.min(7, n))); void (row ? logService('kv').update(id, { value: v }) : logService('kv').create({ id, value: v })); };
  return [goal, set];
}

/** The occurrences of the fitness routines for some days (skipped ones included, so a past day can say Skipped). */
export function useWeek(data: FitnessData, days: DateKey[]): DayModel[] {
  const { occurrences } = useCalendarItems({ from: days[0], to: days[days.length - 1] });
  return useMemo(() => buildWeek({ days, routines: data.routines, occurrences, workouts: data.workouts }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [occurrences, data.routines, data.workouts, days[0]]);
}

/** THE number behind "2 of 4 this week": days done so far and the goal (stored, else what is planned). Plan and Today both read it, so they always agree. */
export function useWeekGoal(data: FitnessData): { goal: number; setGoal: (n: number) => void; done: number } {
  const thisWeek = useMemo(() => weekDays(data.week.from), [data.week.from]);
  const cur = useWeek(data, thisWeek);
  const planned = cur.filter((d) => d.entries.some((e) => e.state !== 'skipped')).length;
  const [goal, setGoal] = useGoal(planned);
  return { goal, setGoal, done: doneDays(data.workouts, thisWeek) };
}
