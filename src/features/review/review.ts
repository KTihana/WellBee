/**
 * Progress review (pure): a Week (7 days) or Month (30 days) summary built only from logs that exist. Rules:
 *  - a section appears only with enough data (week: 3 logged days / nights / check-ins, month: 8); never a zero or a guess;
 *  - wins are plain good facts; a change versus the period before is told only when BOTH periods have enough data;
 *  - one next focus at most: the biggest nutrient gap this period, else short sleep (guideline: 7 h or more).
 * Copy and DNA notes live in the UI; this returns structured facts.
 */
import type { FoodLogEntry, MoodEntry, SleepEntry, WaterEntry, Workout } from '../../lib/db/entities.ts';
import type { NutrientKey } from '../../lib/foods/types.ts';
import { buildPatterns, type Pattern, type PatternInput } from '../../lib/habitPatterns.ts';
import { entryMinutes } from '../../lib/sleep.ts';
import { dayTotals, shiftDay } from '../nutrition/diary.ts';

export type Span = 'week' | 'month';
export const SPAN_DAYS: Record<Span, number> = { week: 7, month: 30 };
const MIN_DAYS: Record<Span, number> = { week: 3, month: 8 };
export const SLEEP_GOAL_MIN = 7 * 60; // AASM/SRS: 7 hours or more (bl.sleep.duration)

export interface ReviewInput {
  today: string; span: Span;
  food: FoodLogEntry[]; water: WaterEntry[]; sleep: SleepEntry[]; mood: MoodEntry[]; workouts: Workout[];
  /** daily "reach it" targets by nutrient, for the gap */
  targets: Partial<Record<NutrientKey, { amount: number; kind: 'min' | 'max' }>>;
  /** habit patterns (month only): the logs they compare; leave out when there are none */
  habits?: Omit<PatternInput, 'today' | 'sleep' | 'mood' | 'food'>;
}

export type Win =
  | { k: 'foodDays'; n: number; of: number }
  | { k: 'sleepGoal'; n: number }
  | { k: 'workouts'; n: number; min: number }
  | { k: 'waterDays'; n: number };
export type Stat =
  | { k: 'food'; kcal: number; protein: number; days: number }
  | { k: 'water'; ml: number; days: number }
  | { k: 'sleep'; minutes: number; nights: number; quality?: number }
  | { k: 'mood'; level: string; count: number }
  | { k: 'movement'; sessions: number; minutes: number };
export type Change = { k: 'sleep' | 'movement' | 'foodDays'; dir: 'up' | 'down'; from: number; to: number };
export type Focus = { k: 'gap'; nutrient: NutrientKey; ratio: number } | { k: 'sleep'; minutes: number };

export interface Review { span: Span; from: string; to: string; wins: Win[]; stats: Stat[]; changes: Change[]; focus?: Focus; /** gentle habit patterns, only when enough days on both sides (see lib/habitPatterns.ts); month only */ patterns: Pattern[] }

const GAP_KEYS: NutrientKey[] = ['fe', 'fibre', 'ca', 'mg', 'zn', 'b12', 'folate', 'vitD', 'vitC', 'k', 'se', 'choline'];
const round = (n: number, d = 0) => { const f = 10 ** d; return Math.round(n * f) / f; };
const inRange = (date: string, from: string, to: string) => date >= from && date <= to;

interface Period {
  foodDays: FoodLogEntry[][]; kcal?: number; protein?: number;
  waterDays: number[]; nights: number[]; quality: number[]; moods: string[]; sessions: Workout[];
}
function collect(i: ReviewInput, from: string, to: string): Period {
  const byDay = new Map<string, FoodLogEntry[]>();
  for (const e of i.food) if (!e.deletedAt && inRange(e.date, from, to)) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const foodDays = [...byDay.values()].filter((d) => d.length >= 2); // one entry is a snack, not a day of eating
  const waterByDay = new Map<string, number>();
  for (const w of i.water) if (!w.deletedAt && inRange(w.date, from, to)) waterByDay.set(w.date, (waterByDay.get(w.date) ?? 0) + w.ml);
  const nights: number[] = []; const quality: number[] = [];
  for (const s of i.sleep) {
    if (s.deletedAt || s.kind === 'nap' || !inRange(s.date, from, to)) continue;
    const m = entryMinutes(s); if (m && m > 0) nights.push(m);
    if (s.quality) quality.push(s.quality);
  }
  const moods = i.mood.filter((m) => !m.deletedAt && inRange(m.date, from, to)).map((m) => m.mood);
  const sessions = i.workouts.filter((w) => !w.deletedAt && inRange(w.date, from, to));
  const totals = foodDays.map((d) => dayTotals(d).totals);
  const avg = (k: NutrientKey) => { const v = totals.map((t) => t[k]).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; };
  return { foodDays, kcal: avg('kcal'), protein: avg('protein'), waterDays: [...waterByDay.values()], nights, quality, moods, sessions };
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export function buildReview(i: ReviewInput): Review {
  const n = SPAN_DAYS[i.span]; const min = MIN_DAYS[i.span];
  const from = shiftDay(i.today, -(n - 1)); const prevTo = shiftDay(from, -1); const prevFrom = shiftDay(prevTo, -(n - 1));
  const p = collect(i, from, i.today); const prev = collect(i, prevFrom, prevTo);
  const wins: Win[] = []; const stats: Stat[] = []; const changes: Change[] = [];

  if (p.foodDays.length >= min && p.kcal != null) {
    stats.push({ k: 'food', kcal: round(p.kcal), protein: round(p.protein ?? 0), days: p.foodDays.length });
    if (p.foodDays.length * 2 >= n) wins.push({ k: 'foodDays', n: p.foodDays.length, of: n });
  }
  if (p.waterDays.length >= min) {
    stats.push({ k: 'water', ml: round(mean(p.waterDays), -1), days: p.waterDays.length });
    wins.push({ k: 'waterDays', n: p.waterDays.length });
  }
  if (p.nights.length >= min) {
    const goalNights = p.nights.filter((m) => m >= SLEEP_GOAL_MIN).length;
    stats.push({ k: 'sleep', minutes: round(mean(p.nights)), nights: p.nights.length, ...(p.quality.length >= min ? { quality: round(mean(p.quality), 1) } : {}) });
    if (goalNights >= 2) wins.push({ k: 'sleepGoal', n: goalNights });
  }
  if (p.moods.length >= min) {
    const c = new Map<string, number>(); for (const m of p.moods) c.set(m, (c.get(m) ?? 0) + 1);
    const [level, count] = [...c].sort((a, b) => b[1] - a[1])[0];
    stats.push({ k: 'mood', level, count: p.moods.length > 0 ? count : 0 });
  }
  if (p.sessions.length >= 1) {
    const minutes = p.sessions.reduce((a, w) => a + (w.durationMin || 0), 0);
    stats.push({ k: 'movement', sessions: p.sessions.length, minutes });
    wins.push({ k: 'workouts', n: p.sessions.length, min: minutes });
  }

  // change versus the previous period, only when both have enough data
  if (p.nights.length >= min && prev.nights.length >= min) {
    const a = mean(prev.nights); const b = mean(p.nights);
    if (Math.abs(b - a) >= 20) changes.push({ k: 'sleep', dir: b > a ? 'up' : 'down', from: round(a), to: round(b) });
  }
  if (p.sessions.length >= 1 && prev.sessions.length >= 1 && p.sessions.length !== prev.sessions.length) changes.push({ k: 'movement', dir: p.sessions.length > prev.sessions.length ? 'up' : 'down', from: prev.sessions.length, to: p.sessions.length });
  if (p.foodDays.length >= min && prev.foodDays.length >= min && Math.abs(p.foodDays.length - prev.foodDays.length) >= 2) changes.push({ k: 'foodDays', dir: p.foodDays.length > prev.foodDays.length ? 'up' : 'down', from: prev.foodDays.length, to: p.foodDays.length });

  // the one next focus
  let focus: Focus | undefined;
  if (p.foodDays.length >= min) {
    const totals = p.foodDays.map((d) => dayTotals(d).totals);
    let worst: { nutrient: NutrientKey; ratio: number } | undefined;
    for (const k of GAP_KEYS) {
      const t = i.targets[k]; if (!t || t.kind !== 'min' || t.amount <= 0) continue;
      const known = totals.map((x) => x[k]).filter((v): v is number => v != null);
      if (known.length < min) continue;
      const ratio = mean(known) / t.amount;
      if (ratio < 0.75 && (!worst || ratio < worst.ratio)) worst = { nutrient: k, ratio };
    }
    if (worst) focus = { k: 'gap', ...worst };
  }
  if (!focus && p.nights.length >= min && mean(p.nights) < SLEEP_GOAL_MIN) focus = { k: 'sleep', minutes: round(mean(p.nights)) };

  const patterns = i.span === 'month' && i.habits ? buildPatterns({ ...i.habits, today: i.today, sleep: i.sleep, mood: i.mood, food: i.food }) : [];
  return { span: i.span, from, to: i.today, wins: wins.slice(0, 3), stats, changes, patterns, ...(focus ? { focus } : {}) };
}

/** True when the review has something to show (the Today card and the page both check this; no empty cards). */
export const hasContent = (r: Review): boolean => r.stats.length > 0;
/** The Today card shows on Sundays (the week) and on the 1st (the month); null on other days. */
export function nudgeSpan(today: string): Span | null {
  const d = new Date(`${today}T12:00:00`);
  if (d.getDate() === 1) return 'month';
  return d.getDay() === 0 ? 'week' : null;
}
