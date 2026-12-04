import type { CalendarItem } from '../../lib/db/entities.ts';

/** ISO weekdays (1..7) the scheduled fitness routines already use, except `skip` (the routine being scheduled). */
export function weekdayNumbers(onCalendar: Map<string, CalendarItem>, skip?: string): number[] {
  const out: number[] = [];
  for (const [id, it] of onCalendar) {
    if (id === skip) continue;
    const r = it.recurrence;
    if (r.kind === 'weekdays') out.push(...r.days);
  }
  return out;
}
