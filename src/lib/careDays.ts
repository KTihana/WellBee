import type { DateKey } from './db/entities.ts';
import { isoWeekday, parseDate } from './recurrence.ts';

/** Shared by Skin care and Hair care: which days a step happens on, and which steps of a card are ticked. Pure. */

/** ISO weekday (Monday = 1 ... Sunday = 7) of a date. */
export const weekdayOf = (d: DateKey): number => isoWeekday(parseDate(d));

/** Does a step with these weekdays happen on `date`? No weekdays (or none stored) = every time. */
export const happensOn = (days: readonly number[] | undefined, date: DateKey): boolean => !days?.length || days.includes(weekdayOf(date));

/** Ids of products whose own days leave `date` out (`ignore` lets a caller skip products the plan already handles). */
export function offToday(days: Readonly<Record<string, readonly number[]>> | undefined, date: DateKey, ignore?: (id: string) => boolean): Set<string> {
  const out = new Set<string>();
  for (const [id, d] of Object.entries(days ?? {})) if (!ignore?.(id) && !happensOn(d, date)) out.add(id);
  return out;
}

/** Toggle one weekday in a list (kept sorted); never empties the list (the last one stays: "every day" is `undefined`). */
export function toggleWeekday(days: readonly number[], d: number): number[] {
  if (days.includes(d)) return days.length > 1 ? days.filter((x) => x !== d) : [...days];
  return [...days, d].sort((a, b) => a - b);
}

/** Extra routines (`x:` ids) are optional: they never decide whether the main routine is done. */
export const EXTRA_PREFIX = 'x:';
/** "Also today" chips (things logged that were not scheduled) are optional too. */
export const ALSO_PREFIX = 'also:';
export const isExtraId = (id: string): boolean => id.startsWith(EXTRA_PREFIX) || id.startsWith(ALSO_PREFIX);

export interface TickState { stored: string[]; complete: boolean; /** steps she skipped (kept apart from "not ticked yet"): finishing never ticks them */ skipped: string[] }

/**
 * The ticked ids of a card: what was stored; when the whole routine is done (guided flow, calendar) every main step she did not skip counts as ticked too.
 * A skipped step is never ticked by finishing the routine.
 */
export function tickedIds(all: readonly string[], stored: readonly string[], complete: boolean, skipped: readonly string[] = []): Set<string> {
  const s = new Set(stored);
  const sk = new Set(skipped);
  if (complete) for (const id of all) if (!isExtraId(id) && !sk.has(id)) s.add(id);
  for (const id of sk) s.delete(id);
  return s;
}

/** The skipped ids that are on this card. */
export const skippedIds = (all: readonly string[], skipped: readonly string[] = []): Set<string> => new Set(skipped.filter((x) => all.includes(x)));

/** Every main step is ticked or skipped, and at least one is really ticked: the routine is finished. */
const finished = (main: readonly string[], ticked: ReadonlySet<string>, sk: ReadonlySet<string>): boolean =>
  main.length > 0 && main.every((x) => ticked.has(x) || sk.has(x)) && main.some((x) => ticked.has(x));

/**
 * One tap on a step. A skipped step is ticked (the skip is taken back). A ticked step is unticked; on a finished routine it becomes skipped, so the
 * routine stays finished for its other steps. The routine is finished exactly when every main step is ticked or skipped (and one is ticked).
 */
export function toggleStep(all: readonly string[], stored: readonly string[], complete: boolean, id: string, skipped: readonly string[] = []): TickState {
  const s = tickedIds(all, stored, complete, skipped);
  const sk = skippedIds(all, skipped);
  if (sk.has(id)) { sk.delete(id); s.add(id); }
  else if (s.has(id)) { s.delete(id); if (complete && !isExtraId(id)) sk.add(id); }
  else s.add(id);
  const main = all.filter((x) => !isExtraId(x));
  const keep = stored.filter((x) => !all.includes(x)); // ticked ids that are not on this card (kept)
  const keepSk = skipped.filter((x) => !all.includes(x));
  return { stored: [...all.filter((x) => s.has(x)), ...keep], skipped: [...all.filter((x) => sk.has(x)), ...keepSk], complete: finished(main, s, sk) };
}

/** "Done all": ticks everything she did not skip, or (when everything is ticked or skipped) clears it all, skips included. */
export function toggleAll(all: readonly string[], stored: readonly string[], complete: boolean, skipped: readonly string[] = []): TickState {
  const s = tickedIds(all, stored, complete, skipped);
  const sk = skippedIds(all, skipped);
  const everything = all.length > 0 && all.every((x) => s.has(x) || sk.has(x)) && all.some((x) => s.has(x));
  const keep = stored.filter((x) => !all.includes(x));
  const keepSk = skipped.filter((x) => !all.includes(x));
  if (everything) return { stored: keep, skipped: keepSk, complete: false };
  const main = all.filter((x) => !isExtraId(x));
  return { stored: [...all.filter((x) => !sk.has(x)), ...keep], skipped: [...all.filter((x) => sk.has(x)), ...keepSk], complete: main.some((x) => !sk.has(x)) };
}

/**
 * The guided routine finished: what she did is ticked, what she skipped is skipped, and the routine is finished. Steps she did not touch (a shorter
 * Lazy version, extras) are left to the "finished" state, which ticks the untouched main steps but never a skipped one.
 */
export function finishRoutine(all: readonly string[], stored: readonly string[], skipped: readonly string[], done: readonly string[], skippedNow: readonly string[]): TickState {
  const sk = new Set([...skipped, ...skippedNow].filter((x) => !done.includes(x)));
  const s = new Set([...stored, ...done].filter((x) => !sk.has(x)));
  const main = all.filter((x) => !isExtraId(x));
  return { stored: [...s], skipped: [...sk], complete: main.some((x) => !sk.has(x)) };
}

/**
 * "Skip today" on one step: a choice, not a miss. The step is left out of the day (not ticked, not counted against her) and the routine counts as
 * finished when every other step is done. The same control takes the skip back (the step is ticked again on a finished routine, else it is open).
 */
export function toggleSkip(all: readonly string[], stored: readonly string[], complete: boolean, id: string, skipped: readonly string[] = []): TickState {
  const s = tickedIds(all, stored, complete, skipped);
  const sk = skippedIds(all, skipped);
  if (sk.has(id)) { sk.delete(id); if (complete && !isExtraId(id)) s.add(id); }
  else { sk.add(id); s.delete(id); }
  const main = all.filter((x) => !isExtraId(x));
  const keep = stored.filter((x) => !all.includes(x));
  const keepSk = skipped.filter((x) => !all.includes(x));
  return { stored: [...all.filter((x) => s.has(x)), ...keep], skipped: [...all.filter((x) => sk.has(x)), ...keepSk], complete: finished(main, s, sk) };
}
