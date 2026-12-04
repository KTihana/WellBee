import type { DateKey, FoodLogEntry, WaterEntry } from './db/entities.ts';
import type { HealthEntry } from './db/health-entities.ts';
import { frequency } from './symptoms.ts';
import { addDays } from './recurrence.ts';

/**
 * Gut > Alongside (pure): per week (Monday first) the bowel movements per logged day next to the average fibre (g) and water (ml) per logged day
 * from the Nutrition logs. Only weeks with bowel data are returned, oldest first. A value is null when that week has no such log: never zero.
 * Nothing is concluded from it: the numbers are only shown next to each other.
 */
export interface AlongsideRow { start: DateKey; bowel: number | null; fibreG: number | null; waterMl: number | null }

const perDayMean = (byDay: Map<DateKey, number>, from: DateKey): number | null => {
  const vals = [...byDay].filter(([d]) => d >= from && d < addDays(from, 7)).map(([, v]) => v);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
};

export function alongside(health: readonly HealthEntry[], food: readonly FoodLogEntry[], water: readonly WaterEntry[], today: DateKey, weeks = 8): AlongsideRow[] {
  const fibre = new Map<DateKey, number>(), ml = new Map<DateKey, number>();
  for (const f of food) { const g = f.nutrients?.fibre; if (!f.deletedAt && typeof g === 'number') fibre.set(f.date, (fibre.get(f.date) ?? 0) + g); }
  for (const w of water) if (!w.deletedAt && typeof w.ml === 'number') ml.set(w.date, (ml.get(w.date) ?? 0) + w.ml);
  return frequency(health, today, weeks).weeks.filter((w) => w.perDay !== null).map((w) => {
    const f = perDayMean(fibre, w.start), m = perDayMean(ml, w.start);
    return { start: w.start, bowel: w.perDay, fibreG: f === null ? null : Math.round(f), waterMl: m === null ? null : Math.round(m) };
  });
}
