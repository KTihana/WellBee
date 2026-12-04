import type { DateKey, Screening } from '../db/entities.ts';

/**
 * PHQ-2 and GAD-2 (public-domain screeners, see docs/mind-sources.md). Each item is answered 0 Not at all, 1 Several days, 2 More than half the days,
 * 3 Nearly every day; a test total is 0-6 and a total of 3 or more is the usual cut-off for "worth a conversation". It is a screen, never a diagnosis.
 */
export const ANSWERS = [0, 1, 2, 3] as const;
export const CUTOFF = 3;
export type Answer = 0 | 1 | 2 | 3;
export type Pair = [Answer, Answer];

export const scoreOf = (pair: readonly number[]): number => pair.reduce((s, v) => s + v, 0);
export const isHigh = (score: number): boolean => score >= CUTOFF;
/** True when either test reached the cut-off. */
export const needsSupportLine = (phq: number, gad: number): boolean => isHigh(phq) || isHigh(gad);

export const isAnswer = (v: unknown): v is Answer => v === 0 || v === 1 || v === 2 || v === 3;

/** The record to store for two answered pairs. */
export function buildScreening(date: DateKey, phq2: Pair, gad2: Pair): Omit<Screening, 'id' | 'createdAt' | 'updatedAt'> {
  return { date, phq2, gad2, phqScore: scoreOf(phq2), gadScore: scoreOf(gad2) };
}

/** Live records, oldest first (works for screenings and reflections). */
export function live<T extends { date: DateKey; createdAt: string; deletedAt?: string }>(list: readonly T[]): T[] {
  return list.filter((s) => !s.deletedAt).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}
/** Live results, oldest first (a day with two results keeps both: nothing is overwritten). */
export function history(list: readonly Screening[]): Screening[] {
  return list.filter((s) => !s.deletedAt).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

interface Dated { date: DateKey; createdAt: string; deletedAt?: string }
const addDays = (d: DateKey, n: number): DateKey => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dow = (d: DateKey): number => new Date(`${d}T12:00:00Z`).getUTCDay();
/** The latest day up to `today` that falls on the weekday of her first check-in (today itself when it is that weekday). */
export function weeklyDay(list: readonly Dated[], today: DateKey): DateKey | undefined {
  const first = live(list)[0];
  if (!first) return undefined;
  return addDays(today, -((dow(today) - dow(first.date) + 7) % 7));
}
/**
 * Weekly: the check-in is offered once a week on the weekday of the first one, and stays offered until it is done (a missed day is not skipped).
 * Due when there is none yet, or the last one is older than the most recent such weekday.
 */
export function dueWeekly(list: readonly Dated[], today: DateKey): boolean {
  const last = live(list).at(-1);
  const day = weeklyDay(list, today);
  return !last || !day || last.date < day;
}
/** The day the next check-in is offered (today when due). */
export function nextDue(list: readonly Dated[], today: DateKey): DateKey {
  const day = weeklyDay(list, today);
  if (!day) return today;
  return dueWeekly(list, today) ? day : addDays(day, 7);
}

/** Rows for the doctor report (the History/report worker reads these): date and both totals, oldest first. */
export const reportRows = (list: readonly Screening[]): { date: DateKey; phq2: number; gad2: number }[] => history(list).map((s) => ({ date: s.date, phq2: s.phqScore, gad2: s.gadScore }));
