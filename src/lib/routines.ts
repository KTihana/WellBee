import type { CalendarItem, CalendarItemType, DateKey, RecurrenceRule, Routine, RoutineKind, RoutineRepeat } from './db/entities.ts';
import { addDays } from './recurrence.ts';

export const routineItemType = (k: RoutineKind): CalendarItemType => k;

/** Recurrence rule for putting a routine on the calendar, starting at `start`. */
export function repeatToRule(r: RoutineRepeat | undefined, start: DateKey): RecurrenceRule {
  if (r?.kind === 'weekdays' && r.days.length) return { kind: 'weekdays', startDate: start, days: [...r.days].sort((a, b) => a - b) };
  if (r?.kind === 'everyNDays') return { kind: 'everyNDays', startDate: start, interval: Math.max(1, Math.floor(r.interval) || 1) };
  return { kind: 'once', startDate: start };
}
export function ruleToRepeat(r: RecurrenceRule): RoutineRepeat {
  if (r.kind === 'weekdays') return { kind: 'weekdays', days: r.days };
  if (r.kind === 'everyNDays') return { kind: 'everyNDays', interval: r.interval };
  return { kind: 'none' };
}

/** Calendar item data for a routine. `start` is the first day. */
export function itemFromRoutine(r: Routine, start: DateKey): Omit<CalendarItem, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    title: r.name, type: routineItemType(r.kind), routineId: r.id, time: r.defaultTime, durationMin: r.defaultDurationMin, remindMin: r.defaultRemindMin, note: r.note,
    recurrence: repeatToRule(r.defaultRepeat, start),
  };
}

/** The item that currently schedules a routine (not archived, still has days from `today` on). Past, ended schedules are history only. */
export function activeItemFor(items: CalendarItem[], routineId: string, today: DateKey): CalendarItem | undefined {
  return items.find((i) => {
    if (i.routineId !== routineId || i.archived || i.deletedAt) return false;
    const rec = i.recurrence;
    if (rec.kind === 'once') return rec.startDate >= today;
    return !rec.endDate || rec.endDate >= today;
  });
}

/** Patch that ends a schedule yesterday (past done days stay in the calendar history); `null` means it never started, so remove it. */
export function takeOffPatch(item: CalendarItem, today: DateKey): Partial<CalendarItem> | null {
  const rec = item.recurrence;
  if (rec.kind === 'once' || rec.startDate >= today) return null;
  return { recurrence: { ...rec, endDate: addDays(today, -1) } as RecurrenceRule };
}

/** "Every day": stored as `everyNDays` with interval 1 (no extra rule kind, so old data stays valid); all seven weekdays count too. */
export function isDaily(r: RoutineRepeat | RecurrenceRule | undefined): boolean {
  if (!r) return false;
  if (r.kind === 'everyNDays') return Math.floor(r.interval) <= 1;
  return r.kind === 'weekdays' && new Set(r.days.filter((d) => d >= 1 && d <= 7)).size === 7;
}

/** "Mon, Wed, Fri" / "Every 3 days" / (`every(1)` = every day) / "Once" (undefined for none). `wd` = 7 short weekday names Mon..Sun. */
export function repeatText(rec: RoutineRepeat | RecurrenceRule | undefined, wd: string[], every: (n: number) => string, once: string): string {
  if (!rec) return once;
  if (isDaily(rec)) return every(1);
  if (rec.kind === 'weekdays') return [...rec.days].sort((a, b) => a - b).map((d) => wd[d - 1]).join(', ');
  if (rec.kind === 'everyNDays') return every(rec.interval);
  return once;
}

/**
 * Old "Routine" items (type custom, no routineId) predate the Routine entity. Returns the Routine to create for each one;
 * the caller then links the item with `routineId`.
 */
export function legacyRoutineFor(item: CalendarItem): Omit<Routine, 'id' | 'createdAt' | 'updatedAt'> | null {
  // one-off custom items ("Call mum") are just calendar items, not routines
  if (item.type !== 'custom' || item.routineId || item.archived || item.deletedAt || item.recurrence.kind === 'once') return null;
  return { kind: 'custom', name: item.title, steps: [], defaultTime: item.time, defaultDurationMin: item.durationMin, defaultRemindMin: item.remindMin, defaultRepeat: ruleToRepeat(item.recurrence), note: item.note, source: 'user' };
}
