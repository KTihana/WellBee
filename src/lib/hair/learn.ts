import { clampEvery } from './schedule.ts';

/** How the scalp feels on a day between washes. */
export type Scalp = 'fresh' | 'bit' | 'oily';
export const SCALP: readonly Scalp[] = ['fresh', 'bit', 'oily'];

/**
 * The wash interval learns from the scalp feel, with no settings: two "Oily" in a row (newest first) means wash a day sooner; three "Fresh" in a row means
 * a day longer. Always inside the allowed range. `feels` = the answers since the last change, newest first.
 */
export function learnEvery(every: number, feels: readonly Scalp[]): number {
  if (feels.length >= 2 && feels[0] === 'oily' && feels[1] === 'oily') return clampEvery(every - 1);
  if (feels.length >= 3 && feels.slice(0, 3).every((f) => f === 'fresh')) return clampEvery(every + 1);
  return every;
}

/** Heat styling: three or more heat days in the last seven suggest a mask. `days` = dates with heat styling logged. */
export function heatMaskSuggested(days: readonly string[], today: string, from: string): boolean {
  return days.filter((d) => d >= from && d <= today).length >= 3;
}

/** Shedding checks, newest first: "More than usual" or "A lot" two months running. */
export type Shed = 'none' | 'little' | 'usual' | 'more' | 'lot';
export const SHED: readonly Shed[] = ['none', 'little', 'usual', 'more', 'lot'];
export const shedHigh = (monthsNewestFirst: readonly (Shed | undefined)[]): boolean => monthsNewestFirst.length >= 2 && [monthsNewestFirst[0], monthsNewestFirst[1]].every((s) => s === 'more' || s === 'lot');
