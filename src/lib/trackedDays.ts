import type { DateKey } from './db/entities.ts';

/** Below this many tracked days the report says how short the data is, so a doctor does not read it as a long record. */
export const SHORT_TRACKING_DAYS = 7;

/** The first of `dates` inside the range (the day tracking began for that area), or undefined when there is none. */
export function trackedSince(dates: readonly DateKey[], range: { from: DateKey; to: DateKey }): DateKey | undefined {
  let first: DateKey | undefined;
  for (const d of dates) if (d >= range.from && d <= range.to && (!first || d < first)) first = d;
  return first;
}
/** Days from `since` to the end of the range, both counted. Never counts days before tracking began; 0 without data. */
export const trackedDays = (since: DateKey | undefined, to: DateKey): number => (since && since <= to ? Math.round((Date.parse(to) - Date.parse(since)) / 864e5) + 1 : 0);
