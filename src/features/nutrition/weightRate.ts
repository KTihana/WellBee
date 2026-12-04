import type { DateKey } from '../../lib/db/entities.ts';
import { trendSeries, weeklyChange, type TrendPoint } from '../../lib/fitness.ts';
import { addDays } from '../../lib/recurrence.ts';
import { KCAL_FLOOR } from './targets.ts';
import { CAL_MAX, clampCalories } from './calorieGoal.ts';

/** Faster than this share of body weight per week is more than a gentle deficit (about 1 %/week, the usual ceiling in sports-nutrition guidance). */
export const FAST_PCT_PER_WEEK = 1;
/** A trend that has moved less than this over 3 weeks counts as stalled. */
export const STALL_KG = 0.2;
export const STALL_DAYS = 21;
/** One gentle step of the goal. */
export const ADJUST_KCAL = 100;

export interface WeightRate {
  /** Trend change per week in kg, rounded to 0.1 (negative = losing). */
  kgPerWeek: number;
  pctPerWeek: number;
  /** 'fast' = losing faster than ~1 %/week; 'stalled' = under 0.2 kg of movement over 3+ weeks; else null. */
  flag: 'fast' | 'stalled' | null;
}

/** Weekly rate from the body weight trend (same smoothing as Fitness > Progress). Null with fewer than 3 weigh-ins or under about a week of history. */
export function weightRate(points: { date: DateKey; kg: number }[], today: DateKey): WeightRate | null {
  if (points.length < 3) return null;
  const series: TrendPoint[] = trendSeries(points);
  const last = series[series.length - 1];
  // a weigh-in in the last 10 days: an old trend says nothing about now
  if (last.date < addDays(today, -10)) return null;
  const d = weeklyChange(series);
  if (d == null) return null;
  const kgPerWeek = Math.round(d * 10) / 10;
  const pct = (d / last.trend) * 100;
  let flag: WeightRate['flag'] = null;
  if (-pct > FAST_PCT_PER_WEEK) flag = 'fast';
  else if (series[0].date <= addDays(last.date, -STALL_DAYS)) {
    const old = [...series].reverse().find((p) => p.date <= addDays(last.date, -STALL_DAYS));
    if (old && Math.abs(last.trend - old.trend) < STALL_KG) flag = 'stalled';
  }
  return { kgPerWeek: kgPerWeek === 0 ? 0 : kgPerWeek, pctPerWeek: Math.round(pct * 10) / 10, flag };
}

/** The one gentle adjust: a bit more food when losing fast, a bit less when stalled (never below her resting floor). Null when no change is sensible. */
export function adjustedGoal(base: number, flag: WeightRate['flag'], floor = KCAL_FLOOR): number | null {
  if (!flag) return null;
  const next = clampCalories(base + (flag === 'fast' ? ADJUST_KCAL : -ADJUST_KCAL));
  if (next === base || next < floor || next > CAL_MAX) return null;
  return next;
}
