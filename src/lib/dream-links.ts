import type { DateKey } from './db/entities.ts';
import { MIN_GROUP, STRENGTH, type FactorKey, type NightRow, type Strength } from './sleep-insights.ts';

/**
 * Dream links: does she write down more (or fewer) dreams after some things? Outcome = a dream was noted for the night (logged nights only).
 * Things: a late last meal, a low mood that evening, a night under her goal, the second half of the cycle (only when cycle data exists;
 * nights without it are left out, so it never shows without periods). Same honesty as the sleep insights: both groups need at least
 * MIN_GROUP nights, the rates must differ by at least MIN_RATE_DIFF (20 points), and the size is Cohen's h (weak 0.2, moderate 0.5,
 * clear 0.8, the same cut-offs as STRENGTH). Below that nothing is returned, so no empty widget. At most MAX_SHOWN, strongest first.
 */
export const MIN_RATE_DIFF = 0.2;
export const MAX_SHOWN = 2;
export type DreamFactor = Extract<FactorKey, 'lateMeal' | 'lowMood' | 'luteal'> | 'shortNight';
export const DREAM_FACTORS: readonly DreamFactor[] = ['lateMeal', 'lowMood', 'shortNight', 'luteal'];
export interface DreamLink { factor: DreamFactor; effect: 'more' | 'less'; /** nights with a dream / nights, with and without the thing */ yesDreams: number; nYes: number; noDreams: number; nNo: number; h: number; strength: Strength }

const asin = (p: number) => 2 * Math.asin(Math.sqrt(p));
export function strengthOfH(h: number): Strength | undefined {
  const a = Math.abs(h);
  return a >= STRENGTH.clear ? 'clear' : a >= STRENGTH.moderate ? 'moderate' : a >= STRENGTH.weak ? 'weak' : undefined;
}

export function dreamLinks(rows: NightRow[], dreamDays: Set<DateKey>, goalMin: number): DreamLink[] {
  const out: DreamLink[] = [];
  for (const factor of DREAM_FACTORS) {
    let nYes = 0, yesDreams = 0, nNo = 0, noDreams = 0;
    for (const r of rows) {
      const g = factor === 'shortNight' ? (r.durationMin == null ? undefined : r.durationMin < goalMin) : r.factors[factor];
      if (g == null) continue;
      const dream = dreamDays.has(r.date);
      if (g) { nYes++; if (dream) yesDreams++; } else { nNo++; if (dream) noDreams++; }
    }
    if (nYes < MIN_GROUP || nNo < MIN_GROUP) continue;
    const pYes = yesDreams / nYes, pNo = noDreams / nNo;
    const h = asin(pYes) - asin(pNo);
    const strength = strengthOfH(h);
    if (!strength || Math.abs(pYes - pNo) < MIN_RATE_DIFF) continue;
    out.push({ factor, effect: h > 0 ? 'more' : 'less', yesDreams, nYes, noDreams, nNo, h, strength });
  }
  return out.sort((a, b) => Math.abs(b.h) - Math.abs(a.h)).slice(0, MAX_SHOWN);
}
