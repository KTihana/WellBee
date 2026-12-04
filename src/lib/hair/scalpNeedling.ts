import type { DateKey } from '../db/entities.ts';
import type { HairLogEntry } from '../db/hair-entities.ts';
import { addDays } from '../recurrence.ts';
import type { TreatmentEntry } from '../skin/treatments.ts';

/**
 * Scalp microneedling (hair growth). Sessions live in `hairLog` as `needling:<id>` records, apart from the face sessions in `skinLog`, so a scalp
 * session never pauses the face plan. Only rules a published source supports are here (see scalp-microneedling-guide.json for the sources):
 *  - minoxidil is left out on the day of the session and restarts 24 hours later (Dhurat 2013, Int J Trichology), so the pause is the session day;
 *  - the gap to the next session defaults to 2 weeks: the biweekly protocol of Faghihi 2021 and the average of one session every 2.6 weeks across
 *    the androgenetic alopecia trials (English 2022). It is a default she can change, not a rule.
 * Nothing about washing times or other scalp products is sourced, so nothing is paused for them.
 */
export const SCALP_DEPTHS: readonly number[] = [0.25, 0.5, 0.6, 1.2, 1.5, 2];
export const SCALP_PREFIX = 'hair-next-';
export const scalpCalId = (id: string): string => `${SCALP_PREFIX}${id}`;
export const SCALP_DEFAULT_WEEKS = 2;
/** Days minoxidil waits: the session day (it restarts 24 h later). */
export const SCALP_MINOXIDIL_PAUSE_DAYS = 1;

/** The scalp sessions in a hair log, newest first, in the same shape as the face sessions so the shared cards and redness check work on both. */
export function scalpSessionsOf(items: readonly HairLogEntry[]): TreatmentEntry[] {
  return items.filter((e) => e.kind === 'needling' && e.date && !e.deletedAt)
    .map((e): TreatmentEntry => ({ id: e.id, date: e.date!, kind: 'microneedling', ...(e.depth ? { depth: e.depth } : {}), ...(e.setting ? { setting: e.setting } : {}), ...(e.weeks ? { weeks: e.weeks } : {}), ...(e.redness ? { redness: e.redness } : {}) }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
export const scalpWeeksOf = (t: Pick<TreatmentEntry, 'weeks'>): number => t.weeks ?? SCALP_DEFAULT_WEEKS;
/** The last day minoxidil waits after a session (the session day). */
export const scalpPausedThrough = (t: Pick<TreatmentEntry, 'date'>): DateKey => addDays(t.date, SCALP_MINOXIDIL_PAUSE_DAYS - 1);
/** Is minoxidil on hold this day (a session happened that day)? */
export const minoxidilWaits = (list: readonly TreatmentEntry[], day: DateKey): boolean => list.some((t) => day >= t.date && day <= scalpPausedThrough(t));
/** The newest session and when the next is due. */
export function nextScalp(list: readonly TreatmentEntry[]): { last: TreatmentEntry; due: DateKey } | null {
  const last = list[0];
  return last ? { last, due: addDays(last.date, scalpWeeksOf(last) * 7) } : null;
}
