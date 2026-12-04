import { STRESS_HIGH_FROM } from '../../lib/stress.ts';
/** Smart nudge rules for Today. Pure (the caller passes the clock and the facts) so they are easy to test. */
export type NudgeReason = 'mood' | 'stress' | 'luteal' | 'bedtime' | 'busy';
/** Stress logged today at or above this (3 = stressed) triggers the nudge. */
export const STRESS_NUDGE_FROM = STRESS_HIGH_FROM;

/** The real mood scale lives in features/today/scales.ts. */
export { LOW_MOODS } from '../today/scales.ts';
export const BUSY_ITEMS = 4;
export const EVENING_FROM_HOUR = 17;
/** Nudge window before bedtime, in minutes before bed: from 60 down to 30. */
export const BED_WINDOW = { from: 60, to: 30 };

export interface NudgeInput {
  now: Date;
  /** 'HH:mm', profile bedtime (default 23:00) */
  bedTime?: string;
  /** an evening mood check-in today was logged as low */
  lowMoodEvening?: boolean;
  /** strongest stress logged today (1-4, 0 or absent = none) */
  stress?: number;
  /** late luteal (the last days before the period) AND a low mood logged today */
  lutealLowMood?: boolean;
  /** a workout is running right now: never nudge */
  liveWorkout?: boolean;
  /** items on today's calendar */
  itemsToday?: number;
  /** Sleep section is switched off: no bedtime nudge */
  sleepHidden?: boolean;
  /** local day ('yyyy-MM-dd') the user last dismissed or started; the card stays hidden for that day */
  handledDay?: string | null;
}

export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

/** Is `now` between 60 and 30 minutes before bedtime (handles bedtimes just after midnight)? */
export function inBedtimeWindow(now: Date, bedTime = '23:00'): boolean {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const until = (toMin(bedTime) - nowMin + 1440) % 1440; // minutes until bed
  return until >= BED_WINDOW.to && until <= BED_WINDOW.from;
}

/** Which reason (if any) to show the "Take a minute to breathe?" card right now. Never nags: handled today means hidden today. */
export function nudgeReason(i: NudgeInput): NudgeReason | null {
  if (i.handledDay === dayOf(i.now) || i.liveWorkout) return null;
  if (i.lowMoodEvening && i.now.getHours() >= EVENING_FROM_HOUR) return 'mood';
  if ((i.stress ?? 0) >= STRESS_NUDGE_FROM) return 'stress';
  if (i.lutealLowMood) return 'luteal';
  if (!i.sleepHidden && inBedtimeWindow(i.now, i.bedTime)) return 'bedtime';
  if ((i.itemsToday ?? 0) >= BUSY_ITEMS) return 'busy';
  return null;
}
