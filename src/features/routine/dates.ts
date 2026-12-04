import type { DateKey } from '../../lib/db/entities.ts';
import { parseDate } from '../../lib/recurrence.ts';

/** A weekday name of a date key in the app language (short = "Thu", long = "Thursday", narrow = "T"). */
export function dowText(date: DateKey, lang: string, width: 'short' | 'long' | 'narrow' = 'short'): string {
  return new Date(parseDate(date) * 86400000 + 43200000).toLocaleDateString(lang === 'hr' ? 'hr-HR' : 'en-GB', { weekday: width, timeZone: 'UTC' });
}
/** Weekday names for ISO weekdays 1..7 (Monday first) in the app language. 2024-01-01 was a Monday. */
export function weekdayNames(lang: string, width: 'short' | 'narrow' = 'short'): string[] {
  return Array.from({ length: 7 }, (_, i) => dowText(`2024-01-0${i + 1}`, lang, width));
}
/** "Mon · Thu" for a list of ISO weekdays; `every` when it is empty or all seven. */
export function daysText(days: readonly number[] | undefined, lang: string, every: string): string {
  if (!days?.length || days.length === 7) return every;
  const names = weekdayNames(lang);
  return days.filter((d) => d >= 1 && d <= 7).map((d) => names[d - 1]).join(' · '); // day 0 = "never" (an active kept in the list with no weekday)
}
