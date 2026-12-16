/**
 * Sleep maths (pure, no React, no storage): duration across midnight and DST, naps, the "usual" bed/wake times, the 7-night
 * series, sleep debt, regularity and the DNA sleep window. Day keys are 'YYYY-MM-DD', times 'HH:mm'. Rules: plan.md "Sleep" and "House rules".
 */
import type { DateKey, SleepEntry } from './db/entities.ts';
import { addDays } from './recurrence.ts';

/** House rules (plan.md): no caffeine within 8 h of bedtime; bed and wake within +/-60 min. */
/** DNA chronotype nudge (weak evidence): at most 30 min, fades out linearly as nights are logged; 0 from the 5th logged night on. */
export const NUDGE = { maxMin: 30, fadeNights: 5 } as const;
/** Share of the DNA nudge still applied after `nights` logged nights with times: 1 with none, 0 from 5. */
export const nudgeWeight = (nights: number): number => Math.max(0, 1 - Math.max(0, nights) / NUDGE.fadeNights);

export const HOUSE = { caffeineHoursBeforeBed: 8, toleranceMin: 60 } as const;
/** WellBee defaults (not DNA, not a house rule): shown as such in "Why?". */
/** The sleep goal setting: 6-10 h in 15-min steps; anything unset or out of range falls back to the 8 h default. */
export const GOAL_MIN = 360, GOAL_MAX = 600, GOAL_STEP = 15;
export const clampGoal = (v: number | null | undefined): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(v / GOAL_STEP) * GOAL_STEP)) : DEFAULTS.targetMin);

/** The under/over-goal pill of the week average: null when within 5 min of the goal. */
export const goalPill = (avgMin: number | undefined, goalMin: number): { kind: 'under' | 'over'; min: number } | null =>
  avgMin == null || Math.abs(avgMin - goalMin) < 5 ? null : { kind: avgMin < goalMin ? 'under' : 'over', min: Math.abs(avgMin - goalMin) };

/** Top of the week chart's bar scale in hours: the goal or the longest night, whichever is more, plus 45 min of headroom. */
export const weekTop = (maxMin: number, goalMin: number) => (Math.max(goalMin, maxMin) + 45) / 60;

export const DEFAULTS = { targetMin: 480, windDownMin: 60, lastMealHoursBeforeBed: 3 } as const;
export const DISTURBANCES = ['heat', 'noise', 'bathroom', 'flushes', 'cramps', 'screens', 'alcohol', 'other'] as const;
export type Disturbance = (typeof DISTURBANCES)[number];
export const NAP_LENGTHS = [20, 30, 60, 90] as const;

const DAY = 1440;
const pad = (n: number) => String(n).padStart(2, '0');

export function toMin(t: string): number { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
export function toTime(min: number): string { const m = ((Math.round(min) % DAY) + DAY) % DAY; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; }
export const shiftTime = (t: string, deltaMin: number): string => toTime(toMin(t) + deltaMin);

/* ---------- duration ---------- */

function tzOffsetMin(epoch: number, tz: string): number {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(epoch)).map((x) => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(epoch / 1000) * 1000) / 60000;
}

/** Epoch ms of a wall-clock time on a day. `tz` (IANA) is for tests; the app uses the device's zone. DST-correct either way. */
export function wallEpoch(day: DateKey, time: string, tz?: string): number {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  if (!tz) return new Date(y, mo - 1, d, h, mi).getTime();
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const first = guess - tzOffsetMin(guess, tz) * 60000;
  return guess - tzOffsetMin(first, tz) * 60000;
}

/**
 * Minutes slept for a night that ENDS on `wakeDay`. A bedtime later than the wake time (23:00 -> 07:00) is the evening before;
 * an earlier one (00:30 -> 07:00) is the same day. Real elapsed time, so the nights the clocks change are 7 h / 9 h, not 8 h.
 * Returns undefined when the times are equal or missing.
 */
export function nightMinutes(wakeDay: DateKey, bed?: string, wake?: string, tz?: string): number | undefined {
  if (!bed || !wake || bed === wake) return undefined;
  const bedDay = toMin(bed) < toMin(wake) ? wakeDay : addDays(wakeDay, -1);
  return Math.round((wallEpoch(wakeDay, wake, tz) - wallEpoch(bedDay, bed, tz)) / 60000);
}

export const isNap = (e: SleepEntry): boolean => e.kind === 'nap';
/** A night entry's length: stored, else computed from its times. */
export const entryMinutes = (e: SleepEntry, tz?: string): number | undefined => e.durationMin ?? nightMinutes(e.date, e.bedTime, e.wakeTime, tz);

/** A nap: starts at `start`, lasts `lengthMin`. Stored as a SleepEntry (kind 'nap') so Undo, history and encryption come for free. */
export function napEntry(date: DateKey, start: string, lengthMin: number): Pick<SleepEntry, 'date' | 'kind' | 'bedTime' | 'wakeTime' | 'durationMin'> {
  return { date, kind: 'nap', bedTime: start, wakeTime: shiftTime(start, lengthMin), durationMin: lengthMin };
}

export const nightsOf = (entries: SleepEntry[]): SleepEntry[] => entries.filter((e) => !isNap(e));
export const napsOf = (entries: SleepEntry[]): SleepEntry[] => entries.filter(isNap);
export const napMinutes = (entries: SleepEntry[], day: DateKey): number => napsOf(entries).filter((e) => e.date === day).reduce((s, e) => s + (e.durationMin ?? 0), 0);
/** The night logged for a day (the latest if there are several). */
export function nightOn(entries: SleepEntry[], day: DateKey): SleepEntry | undefined {
  return nightsOf(entries).filter((e) => e.date === day).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1);
}

/* ---------- usual times ---------- */

/** Median of clock times. Bedtimes are measured from noon so 23:30 and 00:15 sit next to each other. Rounded to 5 minutes. */
export function medianTime(times: string[], bedLike: boolean): string | undefined {
  if (!times.length) return undefined;
  const v = times.map((t) => { const m = toMin(t); return bedLike && m < 720 ? m + DAY : m; }).sort((a, b) => a - b);
  const mid = v.length / 2;
  const med = v.length % 2 ? v[(v.length - 1) / 2] : (v[mid - 1] + v[mid]) / 2;
  return toTime(Math.round(med / 5) * 5);
}

export const USUAL_NIGHTS = 14;
const USUAL_MIN_NIGHTS = 3;
export interface Usual { bed: string; wake: string; from: 'usual' | 'profile'; nights: number }
/** Her usual bed/wake = the median of the last 14 logged nights that have times (at least 3), else the profile defaults (23:00 / 07:00). */
export function usualTimes(entries: SleepEntry[], profile: { bedTime?: string; wakeTime?: string }, today?: DateKey, goalMin: number = DEFAULTS.targetMin): Usual {
  const wake = profile.wakeTime ?? '07:00';
  const fb = { bed: profile.bedTime ?? shiftTime(wake, -goalMin), wake }; // no history and no profile bedtime: sleep goal before the wake time
  const withTimes = nightsOf(entries).filter((e) => e.bedTime && e.wakeTime && (!today || e.date <= today)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, USUAL_NIGHTS);
  if (withTimes.length < USUAL_MIN_NIGHTS) return { ...fb, from: 'profile', nights: withTimes.length };
  return { bed: medianTime(withTimes.map((e) => e.bedTime!), true)!, wake: medianTime(withTimes.map((e) => e.wakeTime!), false)!, from: 'usual', nights: withTimes.length };
}

/* ---------- week, debt, regularity ---------- */

export interface WeekDay { date: DateKey; minutes?: number; quality?: SleepEntry['quality']; logged: boolean; napMin: number }
/** Up to the last `count` logged nights on or before `end` (oldest first), skipping unlogged nights. Pass `'all'` for every logged night. Falls back to `7` empty calendar days ending at `end` when nothing is logged yet. */
export function weekSeries(entries: SleepEntry[], end: DateKey, tz?: string, count: number | 'all' = 7): WeekDay[] {
  const allDates = [...new Set(nightsOf(entries).filter((e) => e.date <= end).map((e) => e.date))].sort();
  const dates = count === 'all' ? allDates : allDates.slice(-count);
  if (dates.length) {
    return dates.map((date) => {
      const n = nightOn(entries, date)!;
      return { date, logged: true, minutes: entryMinutes(n, tz), quality: n.quality, napMin: napMinutes(entries, date) };
    });
  }
  const n = count === 'all' ? 7 : count;
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(end, i - (n - 1));
    const entry = nightOn(entries, date);
    return { date, logged: !!entry, minutes: entry ? entryMinutes(entry, tz) : undefined, quality: entry?.quality, napMin: napMinutes(entries, date) };
  });
}

export interface Debt { debtMin: number; nights: number; avgMin?: number; targetMin: number }
/** Rolling 7 nights vs the target. Only nights with a length count (a missing night is not a deficit); a longer night pays some back. Never negative. */
export function sleepDebt(week: WeekDay[], targetMin: number = DEFAULTS.targetMin): Debt {
  const have = week.filter((d) => d.minutes != null);
  const net = have.reduce((s, d) => s + (targetMin - d.minutes!), 0);
  return { debtMin: Math.max(0, Math.round(net)), nights: have.length, avgMin: have.length ? Math.round(have.reduce((s, d) => s + d.minutes!, 0) / have.length) : undefined, targetMin };
}

export interface Regularity { nights: number; within: number; medianBed?: string; medianWake?: string; toleranceMin: number }
const dev = (a: number, b: number) => { const d = Math.abs(a - b) % DAY; return Math.min(d, DAY - d); };
/** How many of the week's nights had bed AND wake within the tolerance (house rule: 60 min) of the week's median. Needs 3 nights with times, else `nights < 3` and the UI asks for times. */
export function regularity(entries: SleepEntry[], end: DateKey, toleranceMin: number = HOUSE.toleranceMin): Regularity {
  const start = addDays(end, -6);
  const rows = nightsOf(entries).filter((e) => e.date >= start && e.date <= end && e.bedTime && e.wakeTime);
  if (rows.length < USUAL_MIN_NIGHTS) return { nights: rows.length, within: 0, toleranceMin };
  const mb = medianTime(rows.map((e) => e.bedTime!), true)!;
  const mw = medianTime(rows.map((e) => e.wakeTime!), false)!;
  const within = rows.filter((e) => dev(toMin(e.bedTime!), toMin(mb)) <= toleranceMin && dev(toMin(e.wakeTime!), toMin(mw)) <= toleranceMin).length;
  return { nights: rows.length, within, medianBed: mb, medianWake: mw, toleranceMin };
}

/* ---------- the sleep window ---------- */

/** One reason behind a time, for "Why?". `gene` + `evidence` come from the DNA profile traces. */
export type Source =
  | { kind: 'usual'; nights: number }
  | { kind: 'profile' }
  | { kind: 'house'; hours: number }
  | { kind: 'default'; id: 'windDown' | 'lastMeal'; value: number }
  | { kind: 'dna'; gene: string; genotype: string; evidence: 'strong' | 'moderate' | 'preliminary'; summary: string }
  | { kind: 'clamp'; maxMin: number }
  | { kind: 'chrono'; nights: number; minutes: number; faded: boolean; later: boolean }
  | { kind: 'cycle' };
export interface WindowTime { time: string; why: Source[] }
export interface SleepWindow { windDown: WindowTime; lightsOut: WindowTime; wake: WindowTime; caffeine: WindowTime; lastMeal: WindowTime; hasDna: boolean; hasProfile: boolean; caffeineHours: number; lastMealHours: number }

/** A DNA numeric target as the window needs it (see DnaProfile.targets). `sources` are the applied traces. */
export interface DnaNumber { add?: number; set?: number; min?: number; sources: Extract<Source, { kind: 'dna' }>[] }
export interface WindowInput {
  usual: Usual;
  dna?: { shiftMin?: DnaNumber; caffeineHours?: DnaNumber; lastMealHours?: DnaNumber };
  /**
   * Extension point for the cycle phase. The DNA engine and the plan define no sleep rule per phase yet, so nothing is applied
   * and nothing is invented; when they do, return the extra minutes of wind-down here and add a `{ kind: 'cycle' }` source.
   */
  cycleWindDownExtraMin?: number;
}

const baseSource = (u: Usual): Source => (u.from === 'usual' ? { kind: 'usual', nights: u.nights } : { kind: 'profile' });

/**
 * Times (all from lights-out):
 *  - lights-out / wake = her usual times (median of the last 14 nights, else the profile defaults), moved by the chronotype
 *    target `sleep.chronotypeShiftMin`: weak evidence, so capped at +/-30 min and multiplied by `nudgeWeight(nights)` (1 with no logged
 *    nights, fading to 0 at 5: then the window simply follows her nights), rounded to 5 min;
 *  - wind-down = lights-out minus 60 min (WellBee default);
 *  - caffeine cutoff = lights-out minus `sleep.caffeineCutoffHoursBeforeBed` (DNA `set`, never below its `min`), else the house rule (8 h);
 *  - last meal = lights-out minus `nutrition.lateMealCutoffHoursBeforeBed` (same rule), else 3 h (WellBee default).
 * Missing DNA never blocks anything: every row falls back to the house rule / default and says so in its sources.
 */
export function sleepWindow(input: WindowInput): SleepWindow {
  const { usual, dna } = input;
  const raw = dna?.shiftMin?.add ?? 0;
  const capped = Math.max(-NUDGE.maxMin, Math.min(NUDGE.maxMin, raw));
  const weight = nudgeWeight(usual.nights);
  const shift = Math.round((capped * weight) / 5) * 5 || 0;
  const shiftWhy: Source[] = dna?.shiftMin?.sources.length ? [...dna.shiftMin.sources] : [];
  if (shiftWhy.length) {
    if (capped !== raw) shiftWhy.push({ kind: 'clamp', maxMin: NUDGE.maxMin });
    shiftWhy.push({ kind: 'chrono', nights: usual.nights, minutes: shift, faded: weight === 0, later: raw > 0 });
  }
  const base = baseSource(usual);
  const lightsOut = shiftTime(usual.bed, shift);
  const wake = shiftTime(usual.wake, shift);
  const hours = (n: DnaNumber | undefined, fallback: number) => Math.max(n?.set ?? fallback, n?.min ?? 0);
  const cH = hours(dna?.caffeineHours, HOUSE.caffeineHoursBeforeBed);
  const mH = hours(dna?.lastMealHours, DEFAULTS.lastMealHoursBeforeBed);
  const cDna = !!dna?.caffeineHours?.sources.length;
  const mDna = !!dna?.lastMealHours?.sources.length;
  const extra = Math.max(0, input.cycleWindDownExtraMin ?? 0);
  const wdMin = DEFAULTS.windDownMin + extra;
  return {
    lightsOut: { time: lightsOut, why: [base, ...shiftWhy] },
    wake: { time: wake, why: [base, ...shiftWhy] },
    windDown: { time: shiftTime(lightsOut, -wdMin), why: [{ kind: 'default', id: 'windDown', value: wdMin }, ...(extra ? [{ kind: 'cycle' } as Source] : [])] },
    caffeine: { time: shiftTime(lightsOut, -cH * 60), why: cDna ? dna!.caffeineHours!.sources : [{ kind: 'house', hours: HOUSE.caffeineHoursBeforeBed }] },
    lastMeal: { time: shiftTime(lightsOut, -mH * 60), why: mDna ? dna!.lastMealHours!.sources : [{ kind: 'default', id: 'lastMeal', value: DEFAULTS.lastMealHoursBeforeBed }] },
    hasProfile: !!dna,
    hasDna: cDna || mDna || shiftWhy.some((s) => s.kind === 'dna'),
    caffeineHours: cH, lastMealHours: mH,
  };
}

/** Pure bridge from a DnaProfile numeric target: only APPLIED contributions count (held ones, e.g. by pregnancy, are ignored). */
export function dnaNumber(t: { add: number; min?: number; set?: number; contributions: { applied: boolean; trace: { gene: string; genotype: string; evidence: 'strong' | 'moderate' | 'preliminary'; summary: string } }[] } | undefined): DnaNumber | undefined {
  if (!t) return undefined;
  const sources = t.contributions.filter((c) => c.applied).map((c) => ({ kind: 'dna' as const, gene: c.trace.gene, genotype: c.trace.genotype, evidence: c.trace.evidence, summary: c.trace.summary }));
  if (!sources.length) return undefined;
  return { add: t.add, set: t.set, min: t.min, sources };
}

/** "7 h 30 min" pieces for the UI: hours and minutes of a length. */
export const hm = (min: number): { h: number; m: number } => ({ h: Math.floor(Math.abs(min) / 60), m: Math.round(Math.abs(min)) % 60 });
