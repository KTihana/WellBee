import { useCallback, useEffect, useState } from 'react';
import i18n from '../../i18n';
import { monthEnd, monthStart, weekStart, occurrencesInRange, rescheduleRow, rowForOccurrence, type Occurrence } from '../../lib/calendar.ts';
import type { CalendarCompletion, CalendarItem, CompletionStatus, DateKey } from '../../lib/db/entities.ts';
import { logCreate, logRemove, logService, logUpdate, onLogChange } from '../../lib/log';
import { addDays } from '../../lib/recurrence.ts';
import { dayKey } from '../water/water.ts';
import { shortDay } from './dates.ts';
import { joinToastUndo, syncCheckupTick } from './checkupSync.ts';
import './strings.ts';

export type { Occurrence } from '../../lib/calendar.ts';
export interface DateRange { from: DateKey; to: DateKey }

/** Collapse duplicate same-day workout occurrences of the same routine (e.g. legacy repeated one-offs), keeping the recurring/scheduled one and preserving 'done' status. */
function dedupeRoutineOccurrences(occs: Occurrence[]): Occurrence[] {
  const byKey = new Map<string, Occurrence>();
  const out: Occurrence[] = [];
  for (const o of occs) {
    if (o.item.type === 'workout' && o.item.routineId && o.status !== 'skipped') {
      const k = `${o.date}:${o.item.routineId}`;
      const prev = byKey.get(k);
      if (prev) {
        const prevRecurring = prev.item.recurrence.kind !== 'once';
        const curRecurring = o.item.recurrence.kind !== 'once';
        if (curRecurring && !prevRecurring) {
          const idx = out.indexOf(prev);
          const merged: Occurrence = prev.status === 'done' && o.status !== 'done' ? { ...o, status: 'done' } : o;
          if (idx >= 0) out[idx] = merged;
          byKey.set(k, merged);
        } else if (o.status === 'done' && prev.status !== 'done') {
          const idx = out.indexOf(prev);
          const merged: Occurrence = { ...prev, status: 'done' };
          if (idx >= 0) out[idx] = merged;
          byKey.set(k, merged);
        }
        continue;
      }
      byKey.set(k, o);
    }
    out.push(o);
  }
  return out;
}

const occCache = new Map<string, Occurrence[]>();
let occVersion = 0;
async function readOccurrences(from: DateKey, to: DateKey): Promise<Occurrence[]> {
  const v = occVersion;
  const [items, done] = await Promise.all([
    logService('calendarItems').list(),
    // completions are date-indexed; widen the window so moved occurrences are found
    logService('calendarCompletions').repo.byDateRange(addYear(from, -1), to),
  ]);
  const out = dedupeRoutineOccurrences(occurrencesInRange(items, done, from, to));
  if (v === occVersion) occCache.set(`${from}|${to}`, out);
  return out;
}
/** Today's occurrences read ahead of time (WarmRunner and after every calendar change), so Today's plan draws complete in its first frame. */
export const warmCalendarToday = (): Promise<unknown> => { // Today's plan, Fitness's next workout, and the Calendar's first view (this week on the phone, this month on the desktop)
  const d = dayKey(), w = weekStart(d), m = { from: weekStart(monthStart(d)), to: addDays(weekStart(monthEnd(d)), 6) };
  return Promise.all([readOccurrences(d, d), readOccurrences(d, addDays(d, 28)), readOccurrences(w, addDays(w, 6)), readOccurrences(m.from, m.to)]).catch(() => undefined);
};
onLogChange((s) => { if (s === 'calendarItems' || s === 'calendarCompletions') { occVersion++; occCache.clear(); void warmCalendarToday(); } });

/** Live occurrences (with done/skipped state) for an inclusive date range. Reloads on any calendar change. */
export function useCalendarItems(range: DateRange): { occurrences: Occurrence[]; loading: boolean; reload: () => Promise<void> } {
  const { from, to } = range;
  const [occurrences, setOccurrences] = useState<Occurrence[]>(() => occCache.get(`${from}|${to}`) ?? []);
  const [loading, setLoading] = useState(() => !occCache.has(`${from}|${to}`));
  const reload = useCallback(async () => {
    try { setOccurrences(await readOccurrences(from, to)); } catch { setOccurrences([]); } finally { setLoading(false); }
  }, [from, to]);
  useEffect(() => {
    void reload();
    return onLogChange((s) => { if (s === 'calendarItems' || s === 'calendarCompletions') void reload(); });
  }, [reload]);
  return { occurrences, loading, reload };
}

/** Today's occurrences with done state, in time order (all-day first). Used by Today and the Calm nudge. */
export function useItemsToday(forDate?: string): Occurrence[] {
  const today = forDate ?? dayKey();
  return useCalendarItems({ from: today, to: today }).occurrences;
}

const addYear = (d: DateKey, n: number): DateKey => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;

/** The completion row governing the occurrence shown on `date` (follows moves: a row moved here counts). */
async function rowFor(itemId: string, date: DateKey): Promise<CalendarCompletion | undefined> {
  return rowForOccurrence(await logService('calendarCompletions').repo.byDateRange(addYear(date, -1), addYear(date, 1)), itemId, date);
}
const stateOf = (row?: CalendarCompletion): CompletionStatus => (row?.status === 'moved' ? row.movedStatus ?? 'pending' : row?.status ?? 'pending');

/** Set one occurrence to done / skipped / pending (pending removes the row). Shows the Undo toast. */
export async function setOccurrenceStatus(itemId: string, date: DateKey, status: CompletionStatus, extra: { linkedLogId?: string } = {}): Promise<void> {
  await setStatusOnly(itemId, date, status, extra);
  // a check-up follows its tick: last done, next due and its next reminder (one Undo for both)
  if (status === 'done' || status === 'pending') joinToastUndo(await syncCheckupTick(itemId, date, status).catch(() => null));
}
async function setStatusOnly(itemId: string, date: DateKey, status: CompletionStatus, extra: { linkedLogId?: string } = {}): Promise<void> {
  const row = await rowFor(itemId, date);
  if (row?.status === 'moved') { // a moved / changed day keeps its move; only its state changes
    await logUpdate('calendarCompletions', row.id, { movedStatus: status === 'done' || status === 'skipped' ? status : undefined, completedAt: status === 'done' ? new Date().toISOString() : undefined, ...extra }, i18n.t(status === 'done' ? 'calendar.markedDone' : status === 'skipped' ? 'calendar.markedSkipped' : 'calendar.undone'));
    return;
  }
  if (status === 'pending') { if (row) await logRemove('calendarCompletions', row.id, i18n.t('calendar.undone')); return; }
  const msg = i18n.t(status === 'done' ? 'calendar.markedDone' : 'calendar.markedSkipped');
  if (row) await logUpdate('calendarCompletions', row.id, { status, completedAt: status === 'done' ? new Date().toISOString() : undefined, ...extra }, msg);
  else await logCreate('calendarCompletions', { itemId, date, status, completedAt: status === 'done' ? new Date().toISOString() : undefined, ...extra }, msg);
}

/** The one-tap action: pending/skipped -> done, done -> pending. */
export async function toggleOccurrenceDone(itemId: string, date: DateKey): Promise<void> {
  const row = await rowFor(itemId, date);
  await setOccurrenceStatus(itemId, date, stateOf(row) === 'done' ? 'pending' : 'done');
}

type Override = NonNullable<CalendarCompletion['override']>;
/**
 * "Only this day": move this one occurrence to `movedTo` (same day = just a time / title change) and/or override its fields.
 * Stored as one 'moved' row on the series day, so the series (and its end date) stay untouched. Moving back with nothing
 * changed removes the row. Shows the Undo toast.
 */
/** The Undo toast text for a move: "Moved to Fri 13 Nov" / "Premješteno na pet 13. stu". */
export const movedMessage = (to: DateKey, lang = i18n.language): string => i18n.t('calendar.moved', { date: shortDay(to, lang), lng: lang });
export async function rescheduleOccurrence(occ: Occurrence, movedTo: DateKey, override: Override = {}, message = movedMessage(movedTo), replace = false): Promise<void> {
  const prev = await rowFor(occ.itemId, occ.date);
  const merged = replace ? override : { ...(prev?.override ?? {}), ...override };
  const next = rescheduleRow(occ.originDate, prev, movedTo, merged);
  if (!next) { if (prev) await logRemove('calendarCompletions', prev.id, message); return; }
  if (prev) await logUpdate('calendarCompletions', prev.id, { ...next, ...(next.override ? {} : { override: undefined }), ...(next.movedStatus ? {} : { movedStatus: undefined }), ...(next.movedTo ? {} : { movedTo: undefined }) }, message);
  else await logCreate('calendarCompletions', { itemId: occ.itemId, ...next }, message);
}

export type NewCalendarItem = Omit<CalendarItem, 'id' | 'createdAt' | 'updatedAt'>;
