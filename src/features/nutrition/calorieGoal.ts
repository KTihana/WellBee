import type { Workout } from '../../lib/db/entities.ts';
import { suggestKcal, type SuggestInput, type Suggestion } from './targets.ts';

/** Her own daily calorie goal: 1000-4500 kcal in steps of 50. Below LOW_KCAL one gentle line is shown (never blocked). */
export const CAL_MIN = 1000, CAL_MAX = 4500, CAL_STEP = 50, CAL_LOW = 1200;
/** Share of the estimated workout burn added to the day's budget: estimates often run high, so about half. */
export const WORKOUT_SHARE = 0.5;
/** Used only when no body weight is known anywhere. */
export const FALLBACK_KG = 60;

export const clampCalories = (n: number): number => Math.min(CAL_MAX, Math.max(CAL_MIN, Math.round(n)));
/** One tap of - or +: to the next multiple of 50 in that direction (so 1,975 goes to 2,000, not 2,025), kept inside 1000-4500. */
export const stepCalories = (n: number, dir: 1 | -1): number => clampCalories(dir > 0 ? (Math.floor(n / CAL_STEP) + 1) * CAL_STEP : (Math.ceil(n / CAL_STEP) - 1) * CAL_STEP);
export const validCalories = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= CAL_MIN && n <= CAL_MAX;

/**
 * MET values from the Compendium of Physical Activities (Ainsworth et al.; Herrmann et al. 2024), one per workout kind:
 * resistance training 5.0, general cardio (jogging / cycling mix) 7.0, brisk walking 3.8, yoga 2.8, stretching / mobility 2.3, other 4.0.
 */
export const WORKOUT_MET: Record<Workout['kind'], number> = { strength: 5, cardio: 7, walk: 3.8, yoga: 2.8, mobility: 2.3, other: 4 };

/** Estimated kcal burned by one finished workout: its own `kcalBurned` when recorded, else MET x kg x hours. */
export function workoutKcal(w: Pick<Workout, 'kind' | 'durationMin' | 'kcalBurned'>, weightKg?: number): number {
  if (w.kcalBurned != null && w.kcalBurned > 0) return w.kcalBurned;
  if (!(w.durationMin > 0)) return 0;
  return WORKOUT_MET[w.kind] * (weightKg && weightKg > 0 ? weightKg : FALLBACK_KG) * (w.durationMin / 60);
}

/** The allowance for a day: about half of the estimated burn of the logged workouts that day, to the nearest 10. Planned or skipped workouts are not in the log, so they add nothing. */
export function workoutBonus(workouts: Pick<Workout, 'date' | 'kind' | 'durationMin' | 'kcalBurned'>[], date: string, weightKg?: number): number {
  let sum = 0;
  for (const w of workouts) if (w.date === date) sum += workoutKcal(w, weightKg);
  return Math.round((sum * WORKOUT_SHARE) / 10) * 10;
}

export interface CalorieBudget {
  /** The automatic suggestion (from her height, weight and age; the EFSA age figure without them). */
  auto: number;
  suggestion: Suggestion;
  /** Her goal without the workout allowance: her own if set, else automatic. */
  base: number;
  custom: boolean;
  bonus: number;
  /** base + bonus: the day's calorie target. */
  total: number;
}

export function calorieBudget({ body, custom, bonus = 0 }: { body?: SuggestInput; custom?: number | null; bonus?: number }): CalorieBudget {
  const suggestion = suggestKcal(body);
  const isCustom = validCalories(custom);
  const base = isCustom ? custom : suggestion.kcal;
  return { auto: suggestion.kcal, suggestion, base, custom: isCustom, bonus, total: base + bonus };
}
