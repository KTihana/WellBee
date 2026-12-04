import type { ActivityDay, DateKey, FoodLogEntry, MoodEntry, Period, SleepEntry, Workout } from './db/entities.ts';
import { afterCutoff, isCaffeinated } from './caffeine.ts';
import { strengthOfH } from './dream-links.ts';
import { STEPS_GOAL } from './fitness.ts';
import { cycleOn, MIN_GROUP, type Strength } from './sleep-insights.ts';
import { STRESS_HIGH_FROM, stressOf } from './stress.ts';
import { entryMinutes, HOUSE, nightsOf, shiftTime } from './sleep.ts';

/**
 * "Mood patterns": does her mood or stress look different on days with and without one thing? A plain pattern in HER logs, never proof.
 * Same honesty as the sleep insights (docs/sleep-insights.md): every group needs at least MIN_GROUP days, the rates must differ by at least
 * MIN_RATE_DIFF (20 points), the size is Cohen's h (weak 0.2, moderate 0.5, clear 0.8), and below that nothing is returned, so no empty widget.
 * Two outcomes per day: a low mood (the day's latest mood is low or rough) and a stressed day (stress 3 or 4). Per thing only the stronger
 * outcome is kept, at most MAX_SHOWN lines, strongest first. A thing that was not logged on a day leaves that day out of that comparison.
 */
export const MIN_RATE_DIFF = 0.2;
export const MAX_SHOWN = 3;
/** A night under this many minutes is a short night (6 h). */
export const SHORT_NIGHT_MIN = 360;
/** Sleep quality at or under this (1-5) is poor sleep. */
export const POOR_QUALITY = 2;
/** The last this many days before the expected period count as late luteal. */
export const LATE_LUTEAL_DAYS = 7;
/** A day with at least this many calendar items is busy (same number as the Calm nudge). */
export const BUSY_ITEMS = 4;
export const STRESSED_FROM = STRESS_HIGH_FROM;
const LOW_MOODS = ['low', 'rough'];

export type MoodFactor = 'shortSleep' | 'poorSleep' | 'luteal' | 'workout' | 'active' | 'caffeineLate' | 'busy';
export const MOOD_FACTORS: readonly MoodFactor[] = ['shortSleep', 'poorSleep', 'luteal', 'workout', 'active', 'caffeineLate', 'busy'];
export type MoodOutcome = 'lowMood' | 'stressed';

export interface Inputs {
  mood: MoodEntry[]; sleep: SleepEntry[]; periods: Period[]; workouts: Workout[]; activity: ActivityDay[]; food: FoodLogEntry[];
  /** calendar items per day; leave out (undefined) when there are none at all, so quiet days are not counted as "not busy" */
  itemsByDay?: Map<DateKey, number>;
  /** 'HH:mm' last caffeine of the day; default = usual bedtime minus 8 h */
  caffeineCutoff?: string;
  usualBed?: string;
}
export interface DayRow { date: DateKey; lowMood: boolean; stressed?: boolean; factors: Partial<Record<MoodFactor, boolean>> }
export interface MoodInsight { factor: MoodFactor; outcome: MoodOutcome; effect: 'more' | 'less'; yes: number; nYes: number; no: number; nNo: number; h: number; strength: Strength }

const byTime = (a: MoodEntry, b: MoodEntry) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt);

/** Late luteal on a date: the last LATE_LUTEAL_DAYS days of the cycle (from the cycle engine); undefined without cycle data. */
export function lateLutealOn(periods: Period[], date: DateKey): boolean | undefined {
  const c = cycleOn(periods, date);
  if (!c) return undefined;
  return c.phase === 'luteal' && c.day <= c.lengthDays && c.lengthDays - c.day < LATE_LUTEAL_DAYS;
}

/** One row per day with a logged mood: how the day ended (and its stress) plus which things were true that day. */
export function buildRows(i: Inputs): DayRow[] {
  const moodBy = new Map<DateKey, MoodEntry[]>();
  for (const m of i.mood) if (!m.deletedAt) moodBy.set(m.date, [...(moodBy.get(m.date) ?? []), m]);
  const nightBy = new Map<DateKey, SleepEntry>();
  for (const n of nightsOf(i.sleep.filter((s) => !s.deletedAt)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))) nightBy.set(n.date, n);
  const workouts = i.workouts.filter((w) => !w.deletedAt);
  const workoutDays = new Set(workouts.map((w) => w.date));
  const act = new Map(i.activity.filter((a) => !a.deletedAt).map((a) => [a.date, a]));
  const foodBy = new Map<DateKey, FoodLogEntry[]>();
  for (const f of i.food) if (!f.deletedAt) foodBy.set(f.date, [...(foodBy.get(f.date) ?? []), f]);
  const cutoff = i.caffeineCutoff ?? shiftTime(i.usualBed ?? '23:00', -HOUSE.caffeineHoursBeforeBed * 60);
  const rows: DayRow[] = [];
  for (const [date, list] of moodBy) {
    const sorted = [...list].sort(byTime);
    const f: DayRow['factors'] = {};
    const night = nightBy.get(date);
    const mins = night && entryMinutes(night);
    if (mins != null) f.shortSleep = mins < SHORT_NIGHT_MIN;
    if (night?.quality != null) f.poorSleep = night.quality <= POOR_QUALITY;
    const luteal = lateLutealOn(i.periods, date);
    if (luteal != null) f.luteal = luteal;
    f.workout = workoutDays.has(date);
    const a = act.get(date);
    if (a?.steps != null) f.active = a.steps >= STEPS_GOAL;
    const meals = foodBy.get(date);
    if (meals?.length) f.caffeineLate = meals.some((m) => isCaffeinated(m) && afterCutoff(m.time, cutoff));
    if (i.itemsByDay) f.busy = (i.itemsByDay.get(date) ?? 0) >= BUSY_ITEMS;
    const stress = Math.max(0, ...list.map((m) => stressOf(m) ?? 0));
    rows.push({ date, lowMood: LOW_MOODS.includes(sorted[sorted.length - 1].mood), stressed: stress > 0 ? stress >= STRESSED_FROM : undefined, factors: f });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

const asin = (p: number) => 2 * Math.asin(Math.sqrt(p));

/** The patterns worth saying out loud, strongest first, at most MAX_SHOWN. Empty = show nothing. */
export function moodInsights(rows: DayRow[]): MoodInsight[] {
  const out: MoodInsight[] = [];
  for (const factor of MOOD_FACTORS) {
    let best: MoodInsight | undefined;
    for (const outcome of ['lowMood', 'stressed'] as const) {
      let nYes = 0, yes = 0, nNo = 0, no = 0;
      for (const r of rows) {
        const g = r.factors[factor];
        const o = outcome === 'lowMood' ? r.lowMood : r.stressed;
        if (g == null || o == null) continue;
        if (g) { nYes++; if (o) yes++; } else { nNo++; if (o) no++; }
      }
      if (nYes < MIN_GROUP || nNo < MIN_GROUP) continue;
      const pYes = yes / nYes, pNo = no / nNo;
      const h = asin(pYes) - asin(pNo);
      const strength = strengthOfH(h);
      if (!strength || Math.abs(pYes - pNo) < MIN_RATE_DIFF) continue;
      const cand: MoodInsight = { factor, outcome, effect: h > 0 ? 'more' : 'less', yes, nYes, no, nNo, h, strength };
      if (!best || Math.abs(cand.h) > Math.abs(best.h)) best = cand;
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => Math.abs(b.h) - Math.abs(a.h)).slice(0, MAX_SHOWN);
}

export const patternsFrom = (i: Inputs): MoodInsight[] => moodInsights(buildRows(i));

/** The strongest stress logged on a day (0 = none logged); the Calm nudge reads it. */
export function stressOn(mood: MoodEntry[], date: DateKey): number {
  return Math.max(0, ...mood.filter((m) => !m.deletedAt && m.date === date).map((m) => stressOf(m) ?? 0));
}
