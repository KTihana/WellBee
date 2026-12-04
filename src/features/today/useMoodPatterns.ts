import { useEffect, useMemo, useState } from 'react';
import { useLog, logService, onLogChange } from '../../lib/log';
import { occurrencesInRange, groupByDate } from '../../lib/calendar.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { patternsFrom, type MoodInsight } from '../../lib/mood-insights.ts';
import { addDays } from '../../lib/recurrence.ts';
import { useSleepWindow, useUsual } from '../sleep/hooks.ts';
import { dayKey } from '../water/water.ts';

/** How far back the patterns look (days). */
export const LOOKBACK_DAYS = 400;

/** Calendar items per day over the look-back window (undefined when the calendar is empty). */
function useItemsByDay(): Map<DateKey, number> | undefined {
  const [map, setMap] = useState<Map<DateKey, number>>();
  useEffect(() => {
    const load = async () => {
      try {
        const today = dayKey(); const from = addDays(today, -LOOKBACK_DAYS);
        const [items, done] = await Promise.all([logService('calendarItems').list(), logService('calendarCompletions').repo.byDateRange(addDays(from, -365), today)]);
        setMap(items.length ? new Map([...groupByDate(occurrencesInRange(items, done, from, today))].map(([d, o]) => [d, o.length])) : undefined);
      } catch { setMap(undefined); }
    };
    void load();
    return onLogChange((s) => { if (s === 'calendarItems' || s === 'calendarCompletions') void load(); });
  }, []);
  return map;
}

/** The strongest honest patterns in her mood and stress logs (empty until there is enough data). */
export function useMoodPatterns(): MoodInsight[] {
  const mood = useLog('moodLog').items;
  const sleep = useLog('sleepLog').items;
  const periods = useLog('periods').items;
  const workouts = useLog('workouts').items;
  const activity = useLog('activityLog').items;
  const food = useLog('foodLog').items;
  const itemsByDay = useItemsByDay();
  const usual = useUsual();
  const { window } = useSleepWindow();
  const cutoff = window.caffeine.time;
  return useMemo(() => patternsFrom({ mood, sleep, periods, workouts, activity, food, itemsByDay, usualBed: usual.bed, caffeineCutoff: cutoff }), [mood, sleep, periods, workouts, activity, food, itemsByDay, usual.bed, cutoff]);
}
