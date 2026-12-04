import { useMemo } from 'react';
import type { DateKey } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { SUGGESTION_DAYS, shiftDay } from './diary.ts';

/** Last `SUGGESTION_DAYS` days of entries up to and including `today` (live). Read from the shared food-log cache, so it is there in the first render. */
export function useRecentFood(today: DateKey) {
  const { items } = useLog('foodLog');
  return useMemo(() => {
    const from = shiftDay(today, -SUGGESTION_DAYS);
    return items.filter((r) => r.date >= from && r.date <= today);
  }, [items, today]);
}
