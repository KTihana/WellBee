import type { MoodEntry } from './db/entities.ts';

/**
 * Stress is a 5-level scale (1 None, 2 Low, 3 Some, 4 High, 5 Very high) on the same five faces as mood, stored in `MoodEntry.stressLevel`.
 * Older entries hold the 4-level `stress` (1 calm, 2 a bit tense, 3 stressed, 4 very stressed). They are never rewritten: every reader goes through
 * `stressOf`, which maps old to new keeping the meaning: 1 -> 1, 2 -> 2, 3 -> 4 (stressed = High), 4 -> 5 (very stressed = Very high). No schema bump, nothing lost.
 */
export type StressLevel = 1 | 2 | 3 | 4 | 5;
const FROM_LEGACY: Record<number, StressLevel> = { 1: 1, 2: 2, 3: 4, 4: 5 };
export const stressOf = (m: Pick<MoodEntry, 'stress' | 'stressLevel'> | undefined): StressLevel | undefined => m?.stressLevel ?? (m?.stress ? FROM_LEGACY[m.stress] : undefined);
/** From this level up the Calm offer and the "stressed day" pattern apply (High). */
export const STRESS_HIGH_FROM = 4;
