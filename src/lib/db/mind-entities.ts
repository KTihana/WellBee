import type { DateKey, Entity } from './entities.ts';

/**
 * Mind phase 2 (store `mindLog`, DB v19). One row per tap or save, never overwritten: the latest row of a day is the one shown, the older ones stay in the history.
 * Everything is encrypted with the rest of the data; no plain date index. Personal: nothing here is a score (words only), and the personal kinds (good, hard) stay out of the doctor report unless she includes them.
 */
export type MindKind = 'energy' | 'focus' | 'social' | 'pms' | 'hard' | 'helped' | 'good' | 'burnout';
export type PmsKey = 'swings' | 'irritable' | 'anxious' | 'low';
export type SocialLevel = 'none' | 'bit' | 'lot';
export type HelpAnswer = 'yes' | 'bit' | 'no';
/** What she did before "Did it help?": `meditation`, `meditation:<type>`, `vent`, `cold` (calm exercises keep their own yes/no in `calmLog`). */
export type HelpWhat = string;

export interface MindRec extends Entity {
  kind: MindKind;
  date: DateKey;
  time?: string;
  /** energy: 5 = full of energy .. 1 = drained; focus: 5 = sharp .. 1 = scattered (same five faces as mood, left to right) */
  level?: 1 | 2 | 3 | 4 | 5;
  /** social */
  social?: SocialLevel;
  /** pms: the chips she tapped that day (empty = a quiet day); `phase` is the cycle phase at that time, kept as it was */
  symptoms?: PmsKey[];
  phase?: string;
  cycleDay?: number;
  /** hard: 1 a bit, 2 strong, 3 very strong */
  intensity?: 1 | 2 | 3;
  triggers?: string[];
  /** helped */
  what?: HelpWhat;
  answer?: HelpAnswer;
  /** good: up to three short lines */
  lines?: string[];
  /** burnout: the six published items, 0 never/almost never .. 4 always; never shown as a number */
  answers?: number[];
}
