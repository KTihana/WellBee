import type { CycleDay, DateKey, MoodEntry, SkinLogEntry, SleepEntry } from './db/entities.ts';
import type { ExperimentMetric, ExperimentPreset, ExperimentRec } from './db/goal-entities.ts';
import { addDays, parseDate } from './recurrence.ts';
import { nightsOf } from './sleep.ts';

/**
 * Personal experiments (pure): "try X for N weeks", then compare what she watched BEFORE (the same number of days just before the start)
 * with DURING, from the logs that already exist. Honest by design: it is her own few days, never proof. A metric needs MIN_DAYS logged days
 * on both sides; a difference counts only when it is at least MIN_DIFF points AND clearly bigger than the day-to-day noise
 * (about two standard errors). Anything smaller is told as "no clear change".
 */
export const METRICS: readonly ExperimentMetric[] = ['sleep', 'mood', 'skin', 'energy', 'digestion'];
export const MIN_DAYS = 5;
export const MIN_DIFF = 0.3;
/** Noise multiplier: the gap must be this many standard errors wide. */
export const NOISE_SE = 2;
/** Fewer ticked days than this share of the days and the result says so. */
export const LOW_ADHERENCE = 0.5;
export const WEEKS_OPTIONS = [1, 2, 3, 4, 6, 8] as const;

export const PRESETS: readonly { key: ExperimentPreset; weeks: number; watch: ExperimentMetric[] }[] = [
  { key: 'noDairy', weeks: 3, watch: ['skin', 'digestion'] },
  { key: 'magnesium', weeks: 2, watch: ['sleep'] },
  { key: 'noScreens', weeks: 2, watch: ['sleep', 'mood'] },
  { key: 'earlyDinner', weeks: 2, watch: ['sleep', 'digestion'] },
  { key: 'skinProduct', weeks: 4, watch: ['skin'] },
  { key: 'custom', weeks: 2, watch: ['mood'] },
];
export const presetOf = (k: ExperimentPreset) => PRESETS.find((p) => p.key === k) ?? PRESETS[PRESETS.length - 1];

/* ---------- the experiment's days ---------- */
export const plannedEnd = (e: Pick<ExperimentRec, 'startDate' | 'weeks'>): DateKey => addDays(e.startDate!, (e.weeks ?? 2) * 7 - 1);
/** Last day it counts: the day she stopped it, or the planned last day. */
export const lastDay = (e: Pick<ExperimentRec, 'startDate' | 'weeks' | 'stoppedOn'>): DateKey => e.stoppedOn ?? plannedEnd(e);
/** Over: she stopped it, or its last planned day has passed. */
export const isFinished = (e: ExperimentRec, today: DateKey): boolean => !!e.stoppedOn || today > plannedEnd(e);
/** "Day 5 of 14" while running (1-based, never past the length). */
export function dayOf(e: ExperimentRec, today: DateKey): { day: number; of: number } {
  const of = parseDate(lastDay(e)) - parseDate(e.startDate!) + 1;
  return { day: Math.max(1, Math.min(of, parseDate(today) - parseDate(e.startDate!) + 1)), of };
}

/* ---------- one number per day per metric (higher is always better) ---------- */
export interface ExperimentData {
  sleep: Pick<SleepEntry, 'date' | 'quality' | 'kind' | 'deletedAt'>[];
  mood: Pick<MoodEntry, 'date' | 'mood' | 'energy' | 'deletedAt'>[];
  skin: Pick<SkinLogEntry, 'kind' | 'date' | 'feel' | 'deletedAt'>[];
  cycle: Pick<CycleDay, 'date' | 'symptoms' | 'flow' | 'deletedAt'>[];
}
const MOOD_VALUE: Record<string, number> = {
  great: 5, good: 4, okay: 3, low: 2, rough: 1,
  happy: 5, content: 5, calm: 4, tired: 2, anxious: 2, sad: 1, angry: 1,
};
const SKIN_VALUE: Record<string, number> = { great: 5, clear: 5, good: 4, okay: 3, dry: 2, low: 2, breakout: 2, irritated: 2, rough: 1 };
const inRange = (d: DateKey | undefined, from: DateKey, to: DateKey) => !!d && d >= from && d <= to;
const dayMeans = (pairs: [DateKey, number][]): Map<DateKey, number> => {
  const by = new Map<DateKey, number[]>();
  for (const [d, v] of pairs) by.set(d, [...(by.get(d) ?? []), v]);
  return new Map([...by].map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length]));
};

/** Daily values of a metric between two days: sleep = night quality 1-5, mood = mood face 1-5, energy = energy 1-5, skin = skin check-in 1-5, digestion = 1 on a day she logged bloating, 5 on a logged day without it. */
export function dailyValues(metric: ExperimentMetric, d: ExperimentData, from: DateKey, to: DateKey): Map<DateKey, number> {
  switch (metric) {
    case 'sleep': return dayMeans(nightsOf(d.sleep.filter((s) => !s.deletedAt && inRange(s.date, from, to)) as never).filter((s) => s.quality).map((s): [DateKey, number] => [s.date, s.quality!]));
    case 'mood': return dayMeans(d.mood.filter((m) => !m.deletedAt && inRange(m.date, from, to) && m.mood in MOOD_VALUE).map((m): [DateKey, number] => [m.date, MOOD_VALUE[m.mood]]));
    case 'energy': return dayMeans(d.mood.filter((m) => !m.deletedAt && inRange(m.date, from, to) && m.energy).map((m): [DateKey, number] => [m.date, m.energy!]));
    case 'skin': return dayMeans(d.skin.filter((s) => !s.deletedAt && s.kind === 'check' && inRange(s.date, from, to) && s.feel && s.feel in SKIN_VALUE).map((s): [DateKey, number] => [s.date!, SKIN_VALUE[s.feel!]]));
    case 'digestion': return dayMeans(d.cycle.filter((c) => !c.deletedAt && inRange(c.date, from, to) && (c.symptoms.length > 0 || c.flow)).map((c): [DateKey, number] => [c.date, c.symptoms.includes('bloating') ? 1 : 5]));
  }
}

/* ---------- before versus during ---------- */
export type Verdict = 'notEnough' | 'same' | 'up' | 'down';
export interface Comparison { verdict: Verdict; before?: number; during?: number; nBefore: number; nDuring: number }
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const variance = (a: number[]) => { const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1); };

export function compare(before: number[], during: number[]): Comparison {
  const nBefore = before.length, nDuring = during.length;
  if (nBefore < MIN_DAYS || nDuring < MIN_DAYS) return { verdict: 'notEnough', nBefore, nDuring };
  const b = mean(before), d = mean(during), diff = d - b;
  const se = Math.sqrt(variance(before) / nBefore + variance(during) / nDuring);
  const verdict: Verdict = Math.abs(diff) < MIN_DIFF || Math.abs(diff) < NOISE_SE * se ? 'same' : diff > 0 ? 'up' : 'down';
  const r = (x: number) => Math.round(x * 10) / 10;
  return { verdict, before: r(b), during: r(d), nBefore, nDuring };
}

export interface ExperimentResult {
  /** the compared windows */
  before: { from: DateKey; to: DateKey }; during: { from: DateKey; to: DateKey };
  metrics: { metric: ExperimentMetric; cmp: Comparison }[];
  ticked: number; days: number; lowAdherence: boolean;
}
/** The result of an experiment as of `today`: DURING = start to its last day (or today if still running), BEFORE = the same number of days just before the start. */
export function evaluate(e: ExperimentRec, data: ExperimentData, tickDates: readonly DateKey[], today: DateKey): ExperimentResult {
  const start = e.startDate!;
  const end = lastDay(e) < today ? lastDay(e) : today;
  const days = Math.max(1, parseDate(end) - parseDate(start) + 1);
  const during = { from: start, to: end };
  const before = { from: addDays(start, -days), to: addDays(start, -1) };
  const metrics = (e.watch ?? []).map((metric) => ({ metric, cmp: compare([...dailyValues(metric, data, before.from, before.to).values()], [...dailyValues(metric, data, during.from, during.to).values()]) }));
  const ticked = new Set(tickDates.filter((d) => d >= start && d <= end)).size;
  return { before, during, metrics, ticked, days, lowAdherence: ticked / days < LOW_ADHERENCE };
}

export const tickId = (expId: string, date: DateKey) => `tick:${expId}:${date}`;
