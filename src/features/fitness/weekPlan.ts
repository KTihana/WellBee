import type { CalendarItem, DateKey, Routine } from '../../lib/db/entities.ts';
import type { Occurrence } from '../../lib/calendar.ts';
import { isoWeekday, parseDate, addDays } from '../../lib/recurrence.ts';
import { itemFromRoutine } from '../../lib/routines.ts';

/** "This week" changes one date only; "Every week" changes the weekday of the repeating schedule. */
export type Scope = 'week' | 'every';
export const weekdayOf = (d: DateKey): number => isoWeekday(parseDate(d));

/** weekdays (1 = Monday) after removing one and/or adding one; sorted, no duplicates */
export function weekdaysAfter(days: readonly number[], o: { remove?: number; add?: number }): number[] {
  const set = new Set(days);
  if (o.remove != null) set.delete(o.remove);
  if (o.add != null) set.add(o.add);
  return [...set].sort((a, b) => a - b);
}

/** a repeating Monday..Sunday schedule whose weekdays can be edited in place */
export const isWeekly = (i: CalendarItem): boolean => i.recurrence.kind === 'weekdays';

export type Op =
  | { kind: 'skip'; occ: Occurrence }
  | { kind: 'addOnce'; routine: Routine; day: DateKey }
  | { kind: 'days'; item: CalendarItem; days: number[] }
  | { kind: 'addWeekly'; routine: Routine; day: DateKey; weekday: number }
  | { kind: 'move'; occ: Occurrence; to: DateKey };

/**
 * What to do so that `day` shows `choice` (a routine, or 'rest'). `occs` are the day's pending fitness occurrences, `item` is the routine's repeating schedule on the calendar, if any.
 * A weekly schedule is edited only for "Every week"; anything else (or a schedule that is not by weekday) changes just that date.
 */
export function planSetDay(o: { day: DateKey; choice: Routine | 'rest'; scope: Scope; occs: Occurrence[]; itemOf: (routineId: string) => CalendarItem | undefined }): Op[] {
  const ops: Op[] = [];
  const w = weekdayOf(o.day);
  const keep = o.choice === 'rest' ? undefined : o.choice.id;
  for (const occ of o.occs) {
    if (occ.item.routineId === keep) continue;
    if (o.scope === 'every' && isWeekly(occ.series)) { const rec = occ.series.recurrence; if (rec.kind === 'weekdays') ops.push({ kind: 'days', item: occ.series, days: weekdaysAfter(rec.days, { remove: w }) }); }
    else ops.push({ kind: 'skip', occ });
  }
  if (o.choice !== 'rest' && !o.occs.some((x) => x.item.routineId === keep)) {
    const it = o.itemOf(o.choice.id);
    if (o.scope === 'every' && it && isWeekly(it) && it.recurrence.kind === 'weekdays') ops.push({ kind: 'days', item: it, days: weekdaysAfter(it.recurrence.days, { add: w }) });
    else if (o.scope === 'every' && !it) ops.push({ kind: 'addWeekly', routine: o.choice, day: o.day, weekday: w });
    else ops.push({ kind: 'addOnce', routine: o.choice, day: o.day });
  }
  return ops;
}

/** Move what is on `occ` to another day (this week: that date only; every week: the weekday of its schedule). */
export function planMoveDay(o: { occ: Occurrence; to: DateKey; scope: Scope }): Op[] {
  const rec = o.occ.series.recurrence;
  if (o.scope === 'every' && rec.kind === 'weekdays') return [{ kind: 'days', item: o.occ.series, days: weekdaysAfter(rec.days, { remove: weekdayOf(o.occ.date), add: weekdayOf(o.to) }) }];
  return [{ kind: 'move', occ: o.occ, to: o.to }];
}

/** the one-off calendar item for a routine on a date */
export const onceItemFor = (r: Routine, day: DateKey) => ({ ...itemFromRoutine(r, day), recurrence: { kind: 'once' as const, startDate: day } });
/** a repeating item for a routine on one weekday, from `day` on */
export const weeklyItemFor = (r: Routine, day: DateKey, weekday: number) => ({ ...itemFromRoutine(r, day), recurrence: { kind: 'weekdays' as const, startDate: day, days: [weekday] } });

/** the 7 dates Monday..Sunday of the week that starts on `from` (shifted by `weeks`) */
export const weekDays = (from: DateKey, weeks = 0): DateKey[] => Array.from({ length: 7 }, (_, i) => addDays(from, weeks * 7 + i));

/**
 * Move ONE routine to another day (this week: that date; every week: its weekday). The target day keeps what it has, so it can hold two.
 * `swapWith`: the target day's occurrences, which then come to this routine's day (an explicit "Swap").
 */
export function planMove(o: { occ: Occurrence; to: DateKey; scope: Scope; swapWith?: Occurrence[] }): Op[] {
  return [...planMoveDay(o), ...(o.swapWith ?? []).flatMap((x) => planMoveDay({ occ: x, to: o.occ.date, scope: o.scope }))];
}
