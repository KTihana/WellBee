import type { DateKey } from '../db/entities.ts';
import { STRESS_HIGH_FROM } from '../stress.ts';

/**
 * Rule-based, on-device suggestions for Mind > Today. Pure: the caller passes recent facts, this returns up to MAX ids in priority order.
 * Every id has a verified source in docs/mind-sources.md (and in src/features/mind/strings.ts).
 *  - windDown  : short or poor last night  (NHS Every Mind Matters: sleep)
 *  - breathe   : high stress today or the last days  (NHS: breathing exercises for stress)
 *  - walk      : few steps lately  (NHS Every Mind Matters: be active; NHS: natural daylight)
 *  - reachOut  : several low days in the last week  (NHS Every Mind Matters: how to talk about your mental health)
 *  - calmMinute: the gentle default when nothing else applies  (NHS: breathing exercises)
 * Cycle phase is deliberately not used: no verified source says what to suggest in the late luteal phase.
 */
export type RecId = 'windDown' | 'breathe' | 'walk' | 'reachOut' | 'calmMinute';
export const MAX_RECS = 3;
export const SHORT_NIGHT_MIN = 360;   // under 6 h
export const LOW_STEPS = 3000;        // a quiet day
export const LOW_DAYS_FOR_REACH_OUT = 3;

export interface RecInput {
  today: DateKey;
  /** last night's length in minutes and rating 1-5, when logged */
  sleepMin?: number;
  sleepQuality?: number;
  /** stress 1-5 for today and the days before (newest first), only the answered ones */
  stressToday?: number;
  stressRecent: number[];
  /** steps per logged day, newest first (today may be partial and is not passed in) */
  stepsRecent: number[];
  /** mood values 1-5 of the last 7 days (answered days only) */
  moodWeek: number[];
}

export function recommend(i: RecInput): RecId[] {
  const out: RecId[] = [];
  if (i.moodWeek.filter((m) => m <= 2).length >= LOW_DAYS_FOR_REACH_OUT) out.push('reachOut');
  if ((i.sleepMin != null && i.sleepMin < SHORT_NIGHT_MIN) || (i.sleepQuality != null && i.sleepQuality <= 2)) out.push('windDown');
  const recent = i.stressRecent.slice(0, 3);
  if ((i.stressToday ?? 0) >= STRESS_HIGH_FROM || (recent.length >= 2 && recent.filter((s) => s >= STRESS_HIGH_FROM).length >= 2)) out.push('breathe');
  if (i.stepsRecent.length >= 1 && i.stepsRecent.slice(0, 2).every((s) => s < LOW_STEPS)) out.push('walk');
  if (out.length === 0) out.push('calmMinute');
  return out.slice(0, MAX_RECS);
}
