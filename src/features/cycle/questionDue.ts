import type { PeriodStatus } from '../../lib/cycle.ts';

/** The flow and cramps question starts this many days before the predicted start. */
export const QUESTION_LEAD_DAYS = 2;
/** A late period keeps being asked about for this many days after the predicted start. */
export const QUESTION_MAX_LATE_DAYS = 7;

/**
 * Show the flow / cramps question today? On period days (logged and not yet marked ended, or predicted), and on the
 * 2 days before the predicted start. Quiet the rest of the month, with no history, and while pregnancy mode pauses tracking.
 */
export function questionDue(status: PeriodStatus, paused = false): boolean {
  if (paused) return false;
  switch (status.kind) {
    case 'on': return true;
    case 'upcoming': return status.inDays <= QUESTION_LEAD_DAYS;
    case 'today': return true;
    case 'late': return status.days <= QUESTION_MAX_LATE_DAYS;
    default: return false;
  }
}
