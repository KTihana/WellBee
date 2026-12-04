import type { DateKey, FoodLogEntry, MoodEntry, Period, SleepEntry, Workout } from './db/entities.ts';
import { buildModel, phaseOn } from './cycle.ts';
import { addDays } from './recurrence.ts';
import { entryMinutes, HOUSE, nightsOf, toMin } from './sleep.ts';

/**
 * "What seems to help / hurt": compares her nights with and without one thing (evening before the night). Plain correlation in HER logs,
 * never proof. Rules (docs/sleep-insights.md): every group needs at least MIN_GROUP nights; the size of the difference is Cohen's d
 * (difference of the averages over the pooled spread): weak from 0.2, moderate from 0.5, clear from 0.8; below weak, or smaller than
 * 15 minutes / 0.3 quality points, nothing is shown. Pure functions, no I/O.
 */
export const MIN_GROUP = 5;
export const STRENGTH = { weak: 0.2, moderate: 0.5, clear: 0.8 } as const;
export const MIN_DIFF = { duration: 15, quality: 0.3 } as const;
export const MAX_SHOWN = 3;
/** The last meal counts as late within this many hours of bedtime (house rule, same as the sleep window). */
export const LATE_MEAL_HOURS = 3;
const LOW_MOODS = ['low', 'rough'];

export type FactorKey = 'alcohol' | 'screens' | 'noise' | 'heat' | 'caffeine' | 'lateMeal' | 'lowMood' | 'workout' | 'luteal';
export const FACTORS: readonly FactorKey[] = ['alcohol', 'caffeine', 'lateMeal', 'screens', 'noise', 'heat', 'lowMood', 'workout', 'luteal'];
export type Metric = 'duration' | 'quality';
export type Strength = 'weak' | 'moderate' | 'clear';

export interface NightRow { date: DateKey; durationMin?: number; quality?: number; factors: Partial<Record<FactorKey, boolean>> }
export interface Insight { factor: FactorKey; metric: Metric; effect: 'helps' | 'hurts'; /** minutes (duration) or points (quality), yes minus no */ diff: number; nYes: number; nNo: number; d: number; strength: Strength }

/* ---------- cycle (phase maths lives in the cycle engine) ---------- */
export type CyclePhase = 'period' | 'follicular' | 'luteal';
export interface CycleInfo { day: number; phase: CyclePhase; lengthDays: number }
/** Cycle day and a coarse phase on a date, from the cycle engine (src/lib/cycle.ts); null without at least two logged periods (or when the last one is long ago). */
export function cycleOn(periods: Period[], date: DateKey): CycleInfo | null {
  const live = periods.filter((p) => !p.deletedAt);
  if (live.length < 2) return null;
  const m = buildModel(live, date);
  const info = phaseOn(m, date);
  if (!info || info.day > Math.max(m.cycleLength + 10, 40)) return null;
  const phase: CyclePhase = info.phase === 'menstrual' ? 'period' : info.phase === 'luteal' ? 'luteal' : 'follicular';
  return { day: info.day, phase, lengthDays: m.cycleLength };
}

/* ---------- the evening before a night ---------- */
export interface Inputs { sleep: SleepEntry[]; food: FoodLogEntry[]; mood: MoodEntry[]; workouts: Workout[]; periods: Period[]; usualBed: string }

const bedMin = (bed: string): number => { const m = toMin(bed); return m < 720 ? m + 1440 : m; };
const lastTimeOf = <T extends { time?: string; deletedAt?: string }>(rows: T[]): string | undefined => rows.filter((r) => !r.deletedAt && r.time).map((r) => r.time as string).sort().pop();

/** One row per logged night: the outcome (length, quality) and which things were true the evening before (absent = unknown, not "no"). */
export function buildRows(i: Inputs): NightRow[] {
  const foodBy = new Map<DateKey, FoodLogEntry[]>();
  for (const f of i.food) if (!f.deletedAt) foodBy.set(f.date, [...(foodBy.get(f.date) ?? []), f]);
  const moodBy = new Map<DateKey, MoodEntry[]>();
  for (const m of i.mood) if (!m.deletedAt) moodBy.set(m.date, [...(moodBy.get(m.date) ?? []), m]);
  const workoutDays = new Set(i.workouts.filter((w) => !w.deletedAt).map((w) => w.date));
  const rows: NightRow[] = [];
  for (const n of nightsOf(i.sleep.filter((s) => !s.deletedAt))) {
    const eve = addDays(n.date, -1);
    const bed = bedMin(n.bedTime ?? i.usualBed);
    const f: NightRow['factors'] = {};
    const dist = new Set(n.disturbances ?? []);
    if (n.disturbances) for (const k of ['alcohol', 'screens', 'noise', 'heat'] as const) f[k] = dist.has(k);
    if (n.alcoholDrinks != null) f.alcohol = n.alcoholDrinks > 0 || dist.has('alcohol');
    if (n.caffeineLastTime) { const c = toMin(n.caffeineLastTime); f.caffeine = bed - (c < 240 ? c + 1440 : c) < HOUSE.caffeineHoursBeforeBed * 60; }
    const lastMeal = lastTimeOf(foodBy.get(eve) ?? []);
    if (lastMeal && toMin(lastMeal) >= 720) f.lateMeal = bed - toMin(lastMeal) < LATE_MEAL_HOURS * 60;
    const mood = [...(moodBy.get(eve) ?? [])].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt)).pop();
    if (mood) f.lowMood = LOW_MOODS.includes(mood.mood);
    f.workout = workoutDays.has(eve);
    const c = cycleOn(i.periods, eve);
    if (c) f.luteal = c.phase === 'luteal';
    rows.push({ date: n.date, durationMin: entryMinutes(n), quality: n.quality, factors: f });
  }
  return rows;
}

/* ---------- the comparison ---------- */
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const variance = (a: number[], m: number) => (a.length > 1 ? a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1) : 0);

/** Difference of averages, spread-scaled (Cohen's d), or undefined when a group is too small or there is no spread at all. */
export function compare(yes: number[], no: number[]): { diff: number; d: number } | undefined {
  if (yes.length < MIN_GROUP || no.length < MIN_GROUP) return undefined;
  const my = mean(yes), mn = mean(no);
  const pooled = Math.sqrt(((yes.length - 1) * variance(yes, my) + (no.length - 1) * variance(no, mn)) / (yes.length + no.length - 2));
  if (!pooled) return undefined;
  return { diff: my - mn, d: (my - mn) / pooled };
}

export function strengthOf(d: number): Strength | undefined {
  const a = Math.abs(d);
  return a >= STRENGTH.clear ? 'clear' : a >= STRENGTH.moderate ? 'moderate' : a >= STRENGTH.weak ? 'weak' : undefined;
}

/** The patterns worth saying out loud, strongest first, at most MAX_SHOWN, one per thing (its stronger of length / quality). Empty = show nothing. */
export function insights(rows: NightRow[]): Insight[] {
  const out: Insight[] = [];
  for (const factor of FACTORS) {
    let best: Insight | undefined;
    for (const metric of ['duration', 'quality'] as const) {
      const yes: number[] = [], no: number[] = [];
      for (const r of rows) {
        const v = metric === 'duration' ? r.durationMin : r.quality;
        const g = r.factors[factor];
        if (v == null || g == null) continue;
        (g ? yes : no).push(v);
      }
      const c = compare(yes, no);
      const strength = c && strengthOf(c.d);
      if (!c || !strength || Math.abs(c.diff) < MIN_DIFF[metric]) continue;
      const cand: Insight = { factor, metric, effect: c.diff > 0 ? 'helps' : 'hurts', diff: c.diff, nYes: yes.length, nNo: no.length, d: c.d, strength };
      if (!best || Math.abs(cand.d) > Math.abs(best.d)) best = cand;
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, MAX_SHOWN);
}

/* ---------- the context of one night (read-only chips in the dream detail) ---------- */
export interface NightContext { night?: SleepEntry; lateMealTime?: string; mood?: string; cycle?: CycleInfo; disturbances: string[] }

/** What was going on around the night that ended on `date` (the evening before it). Only things that were logged. */
export function nightContext(i: Inputs, date: DateKey): NightContext {
  const eve = addDays(date, -1);
  const night = nightsOf(i.sleep.filter((s) => !s.deletedAt)).find((s) => s.date === date);
  const bed = bedMin(night?.bedTime ?? i.usualBed);
  const meal = lastTimeOf(i.food.filter((f) => f.date === eve));
  const mood = [...i.mood.filter((m) => !m.deletedAt && m.date === eve)].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt)).pop();
  return {
    night,
    lateMealTime: meal && toMin(meal) >= 720 && bed - toMin(meal) < LATE_MEAL_HOURS * 60 ? meal : undefined,
    mood: mood?.mood,
    cycle: cycleOn(i.periods, eve) ?? undefined,
    disturbances: night?.disturbances ?? [],
  };
}
