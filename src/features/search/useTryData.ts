import { useEffect, useMemo, useState } from 'react';
import { cachedStore, onLogChange, warmLogs, type LogOf, type LogStore } from '../../lib/log';
import { useHiddenSections } from '../../lib/sections.ts';
import { isOwned } from '../../lib/supplements/stack.ts';
import type { TryData } from '../../lib/search/suggest.ts';
import { dayKey } from '../water/water.ts';

/** Stores the Try chips read. All are warmed after unlock (WarmRunner); warming here is a no-op when they are already cached. */
const TRY_STORES = ['waterLog', 'moodLog', 'sleepLog', 'activityLog', 'bodyLog', 'skinLog', 'supplements', 'calendarCompletions', 'calendarItems', 'foodLog', 'workouts', 'calmLog'] as const satisfies readonly LogStore[];
const rows = <K extends LogStore>(s: K): LogOf<K>[] => cachedStore(s) ?? [];

/**
 * The Try chips' input, read synchronously from the warmed caches, so the chips are there in the first frame the search opens with.
 * Re-computed when a try store changes (or its cache is filled); sections switched off come from Customize.
 */
export function useTryData(): TryData {
  const hidden = useHiddenSections();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const off = onLogChange((s) => { if ((TRY_STORES as readonly string[]).includes(s)) setTick((n) => n + 1); });
    void warmLogs(TRY_STORES).then(() => { if (live) setTick((n) => n + 1); });
    return () => { live = false; off(); };
  }, []);
  return useMemo(() => {
    const today = dayKey();
    const done = rows('calendarCompletions');
    const supp = rows('supplements');
    return {
      today, hidden,
      skinPeriod: new Date().getHours() < 12 ? 'am' : 'pm',
      water: rows('waterLog'), mood: rows('moodLog'), sleep: rows('sleepLog'), steps: rows('activityLog'), weight: rows('bodyLog'),
      skin: rows('skinLog'),
      suppOwned: supp.filter((x) => !x.stoppedOn && isOwned(x)).map((x) => x.id),
      suppDone: done.filter((c) => c.date === today && c.status === 'done').map((c) => c.itemId),
      food: rows('foodLog'), workouts: rows('workouts'), completions: done,
      items: Object.fromEntries(rows('calendarItems').map((i) => [i.id, { title: i.title, type: i.type }])),
      calm: rows('calmLog'),
    };
  }, [hidden, tick]);
}
