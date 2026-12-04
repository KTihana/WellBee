import { useMemo } from 'react';
import { useLog } from '../../lib/log';
import { recommend, type RecId } from '../../lib/mind/recommend.ts';
import { dayPoints, shiftDay } from '../../lib/mind/series.ts';
import { entryMinutes, nightsOf } from '../../lib/sleep.ts';
import { dayKey } from '../water/water.ts';

/** Today's suggestions, computed here from what is already logged. Nothing leaves the device. `ready` is false until the logs are read, so the card is not drawn and then changed. */
export function useMindRecs(): { ready: boolean; recs: RecId[] } {
  const today = dayKey();
  const mood = useLog('moodLog');
  const sleep = useLog('sleepLog');
  const act = useLog('activityLog');
  const ready = !mood.loading && !sleep.loading && !act.loading;
  const recs = useMemo(() => {
    const night = nightsOf(sleep.items.filter((s) => !s.deletedAt)).filter((s) => s.date === today).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1);
    const week = dayPoints(mood.items, shiftDay(today, -6), today);
    const stepsByDay = new Map<string, number>();
    for (const a of act.items) if (!a.deletedAt && a.steps != null) stepsByDay.set(a.date, (stepsByDay.get(a.date) ?? 0) + a.steps);
    const stepsRecent = [1, 2, 3].map((n) => stepsByDay.get(shiftDay(today, -n))).filter((v): v is number => v != null);
    return recommend({
      today,
      sleepMin: night ? entryMinutes(night) : undefined,
      sleepQuality: night?.quality,
      stressToday: week[6].stress,
      stressRecent: [5, 4, 3].map((i) => week[i].stress).filter((v): v is number => v != null),
      stepsRecent,
      moodWeek: week.map((p) => p.mood).filter((v): v is number => v != null),
    });
  }, [mood.items, sleep.items, act.items, today]);
  return { ready, recs };
}
