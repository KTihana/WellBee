import i18n from '../../i18n';
import { occurrencesInRange, type Occurrence } from '../../lib/calendar.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { logService, useToast } from '../../lib/log';
import { addDays } from '../../lib/recurrence.ts';
import { rescheduleOccurrence } from './hooks.ts';
import { shortDay } from './dates.ts';

/** Elements that accept a dragged occurrence carry `data-drop-date="YYYY-MM-DD"`. */
export function dropDateAt(x: number, y: number): DateKey | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-date]');
  return (el?.dataset.dropDate as DateKey | undefined) ?? null;
}

/** A move onto a day where the same item is already planned would hide it, so it is refused (the item shows once a day). */
export const isTaken = (onDay: Pick<Occurrence, 'itemId'>[], itemId: string): boolean => onDay.some((o) => o.itemId === itemId);

/** Drag & drop (and any other "move to this day"): move this one occurrence, keep its time. Series stay as they are. Undo toast. */
export async function moveOccurrenceToDay(occ: Occurrence, date: DateKey): Promise<'moved' | 'same' | 'taken'> {
  if (date === occ.date) return 'same';
  const [items, rows] = await Promise.all([logService('calendarItems').list(), logService('calendarCompletions').repo.byDateRange(addDays(date, -366), addDays(date, 366))]);
  if (isTaken(occurrencesInRange(items, rows, date, date).filter((o) => o.itemId === occ.itemId), occ.itemId)) { useToast.getState().show(i18n.t('calendar.detail.taken')); return 'taken'; }
  await rescheduleOccurrence(occ, date, {}, i18n.t('calendar.moved', { date: shortDay(date, i18n.language) }));
  return 'moved';
}
