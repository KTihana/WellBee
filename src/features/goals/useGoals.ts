import { useEffect, useMemo, useRef } from 'react';
import i18n from '../../i18n';
import type { UserGoal } from '../../lib/db/goal-entities.ts';
import { currentValue, newlyReached, progressOf, type GoalData, type GoalProgress } from '../../lib/goals.ts';
import { logService, useLog, useToast } from '../../lib/log';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';
import { milestoneText } from './format.ts';

export interface GoalRow { goal: UserGoal; current?: number; progress: GoalProgress }

/** The numbers her measurable goals read (weight, steps, workouts, sleep), live. */
export function useGoalData(): GoalData {
  const today = dayKeyOf(useNow());
  const body = useLog('bodyLog').items, activity = useLog('activityLog').items, workouts = useLog('workouts').items, sleep = useLog('sleepLog').items;
  return useMemo(() => ({ body, activity, workouts, sleep, today }), [body, activity, workouts, sleep, today]);
}

/**
 * Her goals with their progress. A milestone the numbers have reached is written once (`doneOn`), so a later dip never un-ticks it;
 * a quiet toast says so. Nothing is written for custom goals (those are ticked by hand).
 */
export function useGoals(): { rows: GoalRow[]; loading: boolean; data: GoalData } {
  const { items, loading } = useLog('goals');
  const data = useGoalData();
  const rows = useMemo(() => [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((goal) => {
    const current = currentValue(goal.kind, data);
    return { goal, current, progress: progressOf(goal, current) };
  }), [items, data]);
  const busy = useRef(new Set<string>());
  useEffect(() => {
    for (const { goal, current } of rows) {
      const ids = newlyReached(goal, current);
      if (!ids.length || busy.current.has(goal.id)) continue;
      busy.current.add(goal.id);
      void (async () => {
        try {
          const svc = logService('goals');
          const fresh = (await svc.get(goal.id)) ?? goal;
          const hit = newlyReached(fresh, current);
          if (!hit.length) return;
          await svc.update(goal.id, { milestones: fresh.milestones.map((m) => (hit.includes(m.id) ? { ...m, doneOn: data.today } : m)) });
          const last = fresh.milestones.find((m) => m.id === hit[hit.length - 1]);
          if (last) useToast.getState().show(i18n.t('goals.reached', { what: milestoneText(i18n.t.bind(i18n), goal.kind, last) }));
        } catch { /* locked or gone: shown again next time */ } finally { busy.current.delete(goal.id); }
      })();
    }
  }, [rows, data.today]);
  return { rows, loading, data };
}
