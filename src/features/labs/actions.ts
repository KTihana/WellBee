import i18n from '../../i18n';
import type { Checkup, DateKey } from '../../lib/db/entities.ts';
import { CHECKUP_KINDS, markDone, nextDueFor, type CheckupKind } from '../../lib/checkups.ts';
import { logCreate, logRemove, logService, logUpdate } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { shortDay } from '../calendar/dates.ts';
import './strings.ts';

export const kindTitle = (k: CheckupKind) => (i18n.language === 'hr' ? k.hr : k.en);
/** The shown name: a default kind follows the language, a name the user typed stays as it is. */
export const checkupName = (c: Pick<Checkup, 'title' | 'specialty'>): string => {
  const k = CHECKUP_KINDS.find((x) => x.specialty === c.specialty);
  return k && (c.title === k.en || c.title === k.hr) ? kindTitle(k) : c.title;
};

/** Add a suggested check-up with its default interval; nothing else is asked. */
export const addKind = (k: CheckupKind, today: DateKey = dayKey()) =>
  logCreate('checkups', { title: k.en, specialty: k.specialty, everyMonths: k.months, nextDue: nextDueFor({ everyMonths: k.months }, today) }, i18n.t('checkups.saved', { name: kindTitle(k) }));

/** Of a check-up's reminders (ticked ones stay as history) the one for the latest day. */
export const latestItem = <T extends { recurrence: { startDate: string } }>(l: T[]): T | undefined => [...l].sort((a, b) => b.recurrence.startDate.localeCompare(a.recurrence.startDate))[0];

/** The calendar item that reminds of a check-up (a one-off on its due day), if there is one. */
export async function itemOf(checkupId: string) {
  return latestItem((await logService('calendarItems').list()).filter((i) => i.checkupId === checkupId && !i.archived && !i.deletedAt));
}

/** One tap: done today. Last date = today, next due one interval ahead; a calendar reminder follows to the new day. */
export async function doneToday(c: Checkup, today: DateKey = dayKey()): Promise<void> {
  const next = markDone(c, today);
  const ok = await logUpdate('checkups', c.id, next, i18n.t('checkups.doneToast', { name: checkupName(c), when: shortDay(next.nextDue, i18n.language) }));
  if (!ok) return;
  const item = await itemOf(c.id);
  if (item) await logService('calendarItems').update(item.id, { recurrence: { kind: 'once', startDate: next.nextDue } });
}

/** Save edits: uses explicit nextDue if provided, else recomputes from lastDate + interval; calendar reminder syncs if on or toggled. */
export async function saveCheckup(c: Checkup, patch: Pick<Checkup, 'title' | 'everyMonths' | 'lastDate'> & { nextDue?: DateKey; addToCal?: boolean }, today: DateKey = dayKey()): Promise<boolean> {
  const nextDue = patch.nextDue || nextDueFor(patch, today);
  const { addToCal, ...rest } = patch;
  const ok = await logUpdate('checkups', c.id, { ...rest, nextDue }, i18n.t('checkups.saved', { name: patch.title }));
  if (!ok) return false;
  const item = await itemOf(c.id);
  if (addToCal === true) {
    const startDate = nextDue < today ? today : nextDue;
    if (item) await logService('calendarItems').update(item.id, { title: patch.title, recurrence: { kind: 'once', startDate } });
    else await logCreate('calendarItems', { title: patch.title, type: 'checkup', checkupId: c.id, recurrence: { kind: 'once', startDate } }, i18n.t('checkups.addedToast', { name: patch.title, when: shortDay(startDate, i18n.language) }));
  } else if (addToCal === false && item) {
    await logService('calendarItems').remove(item.id).catch(() => undefined);
  } else if (item) {
    await logService('calendarItems').update(item.id, { title: patch.title, recurrence: { kind: 'once', startDate: nextDue } });
  }
  return true;
}

/** Create a new check-up (custom or suggested) with an optional specific appointment date and Calendar reminder. */
export async function createCheckup(data: { title: string; specialty?: Checkup['specialty']; everyMonths: number; lastDate?: DateKey; nextDue?: DateKey; addToCal?: boolean }, today: DateKey = dayKey()): Promise<boolean> {
  const nextDue = data.nextDue || nextDueFor({ everyMonths: data.everyMonths, lastDate: data.lastDate }, today);
  const rec = await logCreate('checkups', {
    title: data.title,
    ...(data.specialty ? { specialty: data.specialty } : {}),
    everyMonths: data.everyMonths,
    ...(data.lastDate ? { lastDate: data.lastDate } : {}),
    nextDue,
  }, i18n.t('checkups.saved', { name: data.title }));
  if (!rec) return false;
  if (data.addToCal) {
    const startDate = nextDue < today ? today : nextDue;
    await logCreate('calendarItems', { title: data.title, type: 'checkup', checkupId: rec.id, recurrence: { kind: 'once', startDate } }, i18n.t('checkups.addedToast', { name: data.title, when: shortDay(startDate, i18n.language) }));
  }
  return true;
}

/** Remove a check-up and its calendar reminder (Undo brings back the check-up). */
export async function removeCheckup(c: Checkup): Promise<void> {
  const item = await itemOf(c.id);
  if (item) await logService('calendarItems').remove(item.id).catch(() => undefined);
  await logRemove('checkups', c.id, i18n.t('checkups.removed', { name: checkupName(c) }));
}

/** Put the check-up on the calendar on its due day (today if that has passed). */
export async function addToCalendar(c: Checkup, when: string, today: DateKey = dayKey()) {
  const due = c.nextDue ?? nextDueFor(c, today);
  return logCreate('calendarItems', { title: checkupName(c), type: 'checkup', checkupId: c.id, recurrence: { kind: 'once', startDate: due < today ? today : due } }, i18n.t('checkups.addedToast', { name: checkupName(c), when }));
}

/** Take the reminder off the calendar. */
export const removeFromCalendar = (itemId: string) => logRemove('calendarItems', itemId, i18n.t('routines.offCalendarToast'));
