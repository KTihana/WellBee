import { occurrencesInRange } from '../calendar.ts';
import { logService } from '../log';
import { addDays } from '../recurrence.ts';
import { hiddenNow, isHidden, sectionOfItemType } from '../sections.ts';
import { markFired, planReminders, type FiredRecord, type PlannedReminder } from './core.ts';
import type { ReminderBackend } from './backend.ts';

const FIRED_KEY = 'wellbee-reminders-fired';
/** Plain localStorage: the record only holds occurrence ids and times (no titles or notes). */
export function readFired(): FiredRecord {
  try { return JSON.parse(localStorage.getItem(FIRED_KEY) ?? '{}') as FiredRecord; } catch { return {}; }
}
export function writeFired(rec: FiredRecord): void {
  try { localStorage.setItem(FIRED_KEY, JSON.stringify(rec)); } catch { /* private mode: worst case one repeat */ }
}

const ymd = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Upcoming reminders (yesterday .. a week ahead) from the calendar data, not yet fired. */
export async function loadPlanned(now: number): Promise<PlannedReminder[]> {
  const today = ymd(now);
  const from = addDays(today, -1);
  const to = addDays(today, 7);
  const [items, rows] = await Promise.all([logService('calendarItems').list(), logService('calendarCompletions').repo.byDateRange(addDays(from, -366), to)]);
  return planReminders(occurrencesInRange(items.filter((i) => i.remindMin !== undefined && !isHidden(hiddenNow(), sectionOfItemType(i.type)) && !hiddenNow().includes('calendar')), rows, from, to), now, readFired());
}

/** One pass: plan, deliver what is due, remember it so it never fires twice. Safe to call as often as you like. */
export async function runReminders(backend: ReminderBackend, show: (r: PlannedReminder) => void, now = Date.now()): Promise<number> {
  if (backend.permission() !== 'granted') return 0;
  const planned = await loadPlanned(now);
  // record before showing so a second tab / overlapping tick cannot double fire
  const dueIds = planned.filter((r) => r.fireAt <= now).map((r) => r.id);
  if (dueIds.length) writeFired(markFired(readFired(), dueIds, now));
  const shown = await backend.sync(planned, now, show);
  return shown.length;
}
