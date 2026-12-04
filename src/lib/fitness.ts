/** Fitness maths (pure): steps and the smoothed weight trend. Data shapes: ActivityDay / BodyEntry in db/entities.ts. */
import type { ActivityDay, BodyEntry, DateKey, Workout } from './db/entities.ts';
import { addDays, parseDate } from './recurrence.ts';
import { weekStart } from './calendar.ts';

/** House rule, evidence res.fit.steps (8,000 to 10,000 steps a day). */
export const STEPS_GOAL = 8000;
/** Weight smoothing: each day pulls the trend 20% towards the scale. */
export const TREND_ALPHA = 0.2;
/** The trend starts at the mean of the first weigh-ins (up to this many), so one high first reading does not drag the line above the dots. */
export const TREND_SEED_COUNT = 4;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Monday to Sunday containing `today`. */
export const weekRange = (today: DateKey): { from: DateKey; to: DateKey } => { const from = weekStart(today); return { from, to: addDays(from, 6) }; };

/** One point per day (latest record wins), sorted by date; drops entries without weight. */
export function weightPoints(entries: Pick<BodyEntry, 'date' | 'weightKg' | 'updatedAt'>[]): { date: DateKey; kg: number }[] {
  const byDay = new Map<DateKey, { kg: number; at: string }>();
  for (const e of entries) {
    if (e.weightKg == null || !(e.weightKg > 0)) continue;
    const cur = byDay.get(e.date);
    if (!cur || e.updatedAt >= cur.at) byDay.set(e.date, { kg: e.weightKg, at: e.updatedAt });
  }
  return [...byDay].map(([date, v]) => ({ date, kg: v.kg })).sort((a, b) => a.date.localeCompare(b.date));
}

export interface TrendPoint { date: DateKey; kg: number; trend: number }

/** Exponential moving average over days: a gap of n days moves the trend by 1 - (1 - alpha)^n, so missed days do not distort it. The trend is seeded with the mean of the first few weigh-ins. */
export function trendSeries(points: { date: DateKey; kg: number }[], alpha = TREND_ALPHA): TrendPoint[] {
  const out: TrendPoint[] = [];
  const seed = points.slice(0, TREND_SEED_COUNT);
  const start = seed.length ? seed.reduce((a, p) => a + p.kg, 0) / seed.length : 0;
  for (const p of points) {
    const prev = out[out.length - 1];
    if (!prev) { out.push({ ...p, trend: start }); continue; }
    const gap = Math.max(1, parseDate(p.date) - parseDate(prev.date));
    const a = 1 - Math.pow(1 - alpha, gap);
    out.push({ ...p, trend: prev.trend + (p.kg - prev.trend) * a });
  }
  return out;
}

/** Trend change over the last week, in kg (negative = down). Baseline = the trend on/before 7 days ago, else the first point when it is at least 5 days older. Undefined when there is not enough history. */
export function weeklyChange(series: TrendPoint[]): number | undefined {
  const last = series[series.length - 1];
  if (!last) return undefined;
  const cut = addDays(last.date, -7);
  const before = [...series].reverse().find((p) => p.date <= cut);
  const base = before ?? (series[0].date <= addDays(last.date, -5) ? series[0] : undefined);
  return base ? last.trend - base.trend : undefined;
}

/** Points within the last `days` days up to `today`. */
export const lastDays = <T extends { date: DateKey }>(series: T[], today: DateKey, days = 30): T[] => series.filter((p) => p.date > addDays(today, -days) && p.date <= today);

export const round1 = (n: number) => Math.round(n * 10) / 10;
