import i18n from '../../i18n';
import { logCreate, logUpdate } from '../../lib/log';
import { rescheduleOccurrence, setOccurrenceStatus } from '../calendar/hooks.ts';
import { takeOffCalendar } from '../calendar';
import { onceItemFor, weeklyItemFor, type Op } from './weekPlan.ts';
import './strings.ts';

/** Apply what the week planner decided, through the calendar's own functions (Undo toast on each). */
export async function applyOps(ops: Op[]): Promise<void> {
  for (const op of ops) {
    if (op.kind === 'skip') await setOccurrenceStatus(op.occ.itemId, op.occ.date, 'skipped');
    else if (op.kind === 'move') await rescheduleOccurrence(op.occ, op.to);
    else if (op.kind === 'addOnce') await logCreate('calendarItems', onceItemFor(op.routine, op.day), i18n.t('fit.plan.changed'));
    else if (op.kind === 'addWeekly') await logCreate('calendarItems', weeklyItemFor(op.routine, op.day, op.weekday), i18n.t('fit.plan.changed'));
    else if (op.kind === 'days') {
      const rec = op.item.recurrence;
      if (rec.kind !== 'weekdays') continue;
      if (!op.days.length) await takeOffCalendar(op.item);
      else await logUpdate('calendarItems', op.item.id, { recurrence: { ...rec, days: op.days } }, i18n.t('fit.plan.changed'));
    }
  }
}
