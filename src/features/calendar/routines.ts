import { useCallback, useEffect, useState } from 'react';
import i18n from '../../i18n';
import type { CalendarItem, DateKey, Routine } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { activeItemFor, itemFromRoutine, legacyRoutineFor, takeOffPatch } from '../../lib/routines.ts';
import { emitLogChange, logCreate, logRemove, logService, logUpdate, onLogChange } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { whenText, type WhenLabels } from './when.ts';
import './strings.ts';

export type NewRoutine = Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>;
export { newId as newStepId };

/**
 * One-time (idempotent) migration: calendar items created as "Routine" before the Routine entity existed (type custom,
 * no routineId) get a Routine of the same name and are linked to it. Safe to call often; it only touches unlinked items.
 */
let migrating: Promise<void> | null = null;
export function migrateLegacyRoutines(): Promise<void> {
  migrating ??= (async () => {
    try {
      for (const item of await logService('calendarItems').list()) {
        const draft = legacyRoutineFor(item);
        if (!draft) continue;
        // Sync-safe: every device derives the same routine id and seeds it (a real edit or delete wins), and the link is a local-only
        // migration write that keeps the item's sync stamp, so it never overwrites an edit of that item made on another device.
        const id = `legacy-${item.id}`;
        await logService('routines').seed({ ...draft, id });
        if (!(await logService('routines').get(id))) continue; // removed in the group: leave the item as it is
        await logService('calendarItems').repo.put({ ...item, routineId: id }, { keepTimestamps: true, silent: true });
        emitLogChange('calendarItems');
      }
    } catch { /* locked or no storage: try again next time */ migrating = null; }
  })();
  return migrating;
}

export interface RoutinesState { routines: Routine[]; /** the item scheduling each routine, if it is on the calendar */ onCalendar: Map<string, CalendarItem>; loading: boolean }

/** Live list of routines (oldest first) and which ones are on the calendar. */
let lastState: RoutinesState | null = null; // the last read: a screen that opens later starts with it (no empty first frame)
export async function warmRoutines(): Promise<void> {
  try {
    await migrateLegacyRoutines();
    const [routines, items] = await Promise.all([logService('routines').list(), logService('calendarItems').list()]);
    const today = dayKey();
    const onCalendar = new Map<string, CalendarItem>();
    for (const r of routines) { const it = activeItemFor(items, r.id, today); if (it) onCalendar.set(r.id, it); }
    lastState = { routines, onCalendar, loading: false };
  } catch { /* locked: the screen reads it itself */ }
}
onLogChange((s) => { if (s === 'routines' || s === 'calendarItems') lastState = null; });

export function useRoutines(): RoutinesState {
  const [state, setState] = useState<RoutinesState>(() => lastState ?? { routines: [], onCalendar: new Map(), loading: true });
  const reload = useCallback(async () => {
    try {
      await warmRoutines();
      if (lastState) setState(lastState);
    } catch { setState((s) => ({ ...s, loading: false })); }
  }, []);
  useEffect(() => { void reload(); return onLogChange((s) => { if (s === 'routines' || s === 'calendarItems') void reload(); }); }, [reload]);
  return state;
}

/** Put a routine on the calendar from `start` (default today) using its default repeat. Undo toast. */
export async function putOnCalendar(routine: Routine, start: DateKey = dayKey(), labels?: WhenLabels): Promise<CalendarItem | undefined> {
  const data = itemFromRoutine(routine, start);
  const when = labels ? whenText(data.recurrence, data.time, start, labels) : '';
  return logCreate('calendarItems', data, when ? i18n.t('routines.addedToast', { name: routine.name, when }) : i18n.t('routines.onCalendarToast', { name: routine.name }));
}

/** A one-off dated item (not a routine): the next microneedling session, a check-up. `id` is stable so the toggle finds it again. */
export interface OnceItem { id: string; date: DateKey; title: string }
export const onceItemData = (o: OnceItem) => ({ id: o.id, title: o.title, type: 'custom' as const, recurrence: { kind: 'once' as const, startDate: o.date } });
/** Put a one-off item on the calendar (Undo toast), or take it off again (Undo toast). */
export async function putOnceOnCalendar(o: OnceItem, name: string, when: string): Promise<void> {
  await logCreate('calendarItems', onceItemData(o) as never, i18n.t('routines.addedToast', { name, when }));
}
export async function takeOnceOff(id: string): Promise<void> { await logRemove('calendarItems', id, i18n.t('routines.offCalendarToast')); }

/** End the schedule but keep the routine (and the done history before today). Undo toast. */
export async function takeOffCalendar(item: CalendarItem, today: DateKey = dayKey()): Promise<boolean> {
  const patch = takeOffPatch(item, today);
  const msg = i18n.t('routines.offCalendarToast');
  if (patch) return logUpdate('calendarItems', item.id, patch, msg);
  await logRemove('calendarItems', item.id, msg);
  return true;
}

/** Create a routine, optionally putting it on the calendar right away. Returns the routine, or undefined if saving failed. */
export async function createRoutine(data: NewRoutine, opts: { putOnCalendar?: boolean; start?: DateKey } = {}): Promise<Routine | undefined> {
  const routine = await logCreate('routines', data, i18n.t('routines.saved'));
  if (routine && opts.putOnCalendar) await putOnCalendar(routine, opts.start);
  return routine;
}

/** Edit a routine; what the linked calendar item shows (title, kind, note) follows. */
export async function updateRoutine(routine: Routine, patch: Partial<Routine>, linked?: CalendarItem): Promise<boolean> {
  const ok = await logUpdate('routines', routine.id, patch, i18n.t('routines.updated'));
  if (ok && linked) {
    const next = { ...routine, ...patch };
    const follow: Partial<CalendarItem> = { title: next.name, type: next.kind, note: next.note };
    if ('defaultTime' in patch) follow.time = next.defaultTime;
    if ('defaultDurationMin' in patch) follow.durationMin = next.defaultDurationMin;
    if ('defaultRemindMin' in patch) follow.remindMin = next.defaultRemindMin;
    await logUpdate('calendarItems', linked.id, follow, i18n.t('routines.updated'));
  }
  return ok;
}

/** Delete a routine (Undo toast). Its schedule is ended too; past done days stay in the history. */
export async function removeRoutine(routine: Routine, linked?: CalendarItem): Promise<void> {
  if (linked) { const patch = takeOffPatch(linked, dayKey()); if (patch) await logService('calendarItems').update(linked.id, patch); else await logService('calendarItems').remove(linked.id); }
  await logRemove('routines', routine.id, i18n.t('routines.removed', { name: routine.name }));
}
