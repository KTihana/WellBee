import type { DateKey } from '../../lib/db/entities.ts';
import type { PeriodStatus } from '../../lib/cycle.ts';

const KEY = 'wellbee.periodPrompt.dismissed';
/** The prompt starts this many days before the predicted start and stays until the start is logged (or this many days late). */
export const PROMPT_LEAD_DAYS = 2;
export const PROMPT_MAX_LATE_DAYS = 14;

export type PeriodCardKind = 'prompt' | 'log' | null;

/** Which Today card: the daily log during the period, "Period started today?" around the predicted start, else nothing. "Not yet" hides the prompt for the day. */
export function periodCardKind(status: PeriodStatus, today: DateKey, dismissedOn: string | null, paused = false): PeriodCardKind {
  if (paused) return null;
  if (status.kind === 'on') return 'log';
  if (dismissedOn === today) return null;
  if (status.kind === 'upcoming') return status.inDays <= PROMPT_LEAD_DAYS ? 'prompt' : null;
  if (status.kind === 'today') return 'prompt';
  if (status.kind === 'late') return status.days <= PROMPT_MAX_LATE_DAYS ? 'prompt' : null;
  return null;
}

export const readPeriodDismissed = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const writePeriodDismissed = (day: DateKey) => { try { localStorage.setItem(KEY, day); } catch { /* per-device convenience only */ } };
