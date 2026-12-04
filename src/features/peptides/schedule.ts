import i18n from '../../i18n';
import type { CalendarItem, DateKey } from '../../lib/db/entities.ts';
import type { PeptideRec } from '../../lib/db/peptide-entities.ts';
import { logService, logUpdate } from '../../lib/log';
import { peptideName } from '../../lib/peptides.ts';
import { expandOccurrences, isoWeekday, parseDate } from '../../lib/recurrence.ts';
import { dayKey } from '../water/water.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
/** One calendar item per peptide with a stable id, so two devices make one and a removed one is never brought back by itself. */
export const scheduleId = (peptideId: string) => `peptide:${peptideId}`;
export const SCHEDULE_TIME = '08:00';
const titleOf = (p: PeptideRec) => t('pept.sched.title', { name: peptideName(p, t) });

/** The weekly rule: her weekday (the day of the last dose, else today), from today. */
export function weeklyRule(lastDose: { date: DateKey } | undefined, today: DateKey = dayKey()) {
  const wd = isoWeekday(parseDate(lastDose?.date ?? today));
  return { kind: 'weekdays' as const, startDate: today, days: [wd] };
}

/** Put the weekly dose on the calendar (on) or take it off (archived, never deleted, so "off" sticks). */
export async function setSchedule(p: PeptideRec, on: boolean, lastDose?: { date: DateKey; time: string }): Promise<void> {
  const svc = logService('calendarItems');
  const id = scheduleId(p.id), cur = await svc.get(id);
  const rule = weeklyRule(lastDose);
  const time = lastDose?.time || SCHEDULE_TIME;
  if (!cur) { if (on) await svc.seed({ id, title: titleOf(p), type: 'custom', time, recurrence: rule } as never); return; }
  if (cur.deletedAt) { if (on) await svc.repo.put({ ...cur, deletedAt: undefined, archived: false, title: titleOf(p), time, recurrence: rule }); return; }
  await logUpdate('calendarItems', cur.id, on ? { archived: false, title: titleOf(p), time, recurrence: rule } : { archived: true }, t(on ? 'pept.sched.added' : 'pept.sched.off'));
}

/** A dose taken on a scheduled day ticks that day in the calendar. */
export async function tickScheduled(item: CalendarItem | undefined, date: DateKey): Promise<void> {
  if (!item || !expandOccurrences(item.recurrence, date, date).length) return;
  const svc = logService('calendarCompletions');
  try {
    const rows = await svc.list(date);
    if (!rows.some((r) => r.itemId === item.id && r.date === date)) await svc.create({ itemId: item.id, date, status: 'done', completedAt: new Date().toISOString() });
  } catch { /* the calendar tick is a convenience */ }
}
