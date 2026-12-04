import type { Occurrence } from '../calendar.ts';
import type { ReminderOffset } from '../db/entities.ts';

/** How long after the event time a missed reminder may still fire (the app was closed / asleep): after that it is stale and dropped. */
export const GRACE_MS = 15 * 60_000;

export const REMINDER_OFFSETS: ReminderOffset[] = [0, 10, 30];

/** One reminder to deliver: what, for which occurrence, and when. `id` changes when the time or lead changes, so a moved item can remind again. */
export interface PlannedReminder {
  /** `${occurrence key}#${HH:mm}#${offset}`: the "already fired" record is keyed by this */
  id: string;
  /** occurrence key (notification tag) */
  key: string;
  itemId: string;
  title: string;
  kind: string;
  date: string;
  time: string;
  offsetMin: ReminderOffset;
  /** epoch ms the reminder should show */
  fireAt: number;
  /** epoch ms of the event itself */
  eventAt: number;
}

/** Local date 'YYYY-MM-DD' + 'HH:mm' -> epoch ms (local time zone). */
export function localMs(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi, 0, 0).getTime();
}

/**
 * Reminders for the given occurrences, sorted by fire time. Skips: no reminder set, all-day (no time), done / skipped
 * occurrences and anything already in `fired`. Uses the occurrence as shown, so a moved day or an "Only this day" time
 * fires at the new time. Includes past-due ones still inside the grace window and every future one (a native backend
 * can schedule the whole list; the web backend only shows the due ones).
 */
export function planReminders(occurrences: Occurrence[], now: number, fired: ReadonlySet<string> | Record<string, unknown> = new Set()): PlannedReminder[] {
  const has = (id: string) => (fired instanceof Set ? fired.has(id) : id in fired);
  const out: PlannedReminder[] = [];
  for (const o of occurrences) {
    const offset = o.item.remindMin;
    if (offset === undefined || !o.time || o.status === 'done' || o.status === 'skipped' || o.status === 'moved') continue;
    const eventAt = localMs(o.date, o.time);
    const fireAt = eventAt - offset * 60_000;
    if (now > eventAt + GRACE_MS) continue;
    const id = `${o.key}#${o.time}#${offset}`;
    if (has(id)) continue;
    out.push({ id, key: o.key, itemId: o.itemId, title: o.item.title, kind: o.item.type, date: o.date, time: o.time, offsetMin: offset, fireAt, eventAt });
  }
  return out.sort((a, b) => a.fireAt - b.fireAt || a.title.localeCompare(b.title));
}

/** The reminders that should show right now. */
export const dueReminders = (planned: PlannedReminder[], now: number): PlannedReminder[] => planned.filter((r) => r.fireAt <= now);

/** When the next not-yet-due reminder fires (epoch ms), or undefined. */
export const nextFireAt = (planned: PlannedReminder[], now: number): number | undefined => planned.find((r) => r.fireAt > now)?.fireAt;

/** Small "already fired" record: id -> fired-at ms. Old entries are dropped so it never grows. */
export type FiredRecord = Record<string, number>;
export const FIRED_KEEP_MS = 3 * 24 * 3600_000;
export function markFired(rec: FiredRecord, ids: string[], now: number): FiredRecord {
  const next: FiredRecord = {};
  for (const [k, v] of Object.entries(rec)) if (now - v < FIRED_KEEP_MS) next[k] = v;
  for (const id of ids) next[id] = now;
  return next;
}
