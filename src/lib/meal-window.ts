/**
 * Meal timing window (pure: no React, no clock, no storage). A quiet guide, never a fasting rule.
 *  - first meal  = about 1-2 h after her wake time (default 90 min, from the Sleep window so the chronotype nudge carries over);
 *  - last meal   = the Sleep window's "Last meal" time, reused as is (3 h before lights out, or the MTNR1B DNA value);
 *  - length      = whatever that gives, kept near 10-12 h by moving the first meal inside its 1-2 h range;
 *  - logged meals fine-tune it: if she reliably starts later/earlier or finishes earlier, the window follows her real pattern, inside bounds
 *    (first meal 1-3 h after waking, never later than the Sleep page's last meal, never shorter than 10 h);
 *  - cycle: no change (only a "a snack is fine" note in the luteal phase); pregnancy mode "trying"/"pregnant": no window at all.
 * Evidence ids are entries of docs/evidence/research.json (meal-window.test.ts checks ids and grades against the file).
 */
import type { DateKey } from './db/entities.ts';
import type { Phase } from './cycle.ts';
import { addDays } from './recurrence.ts';
import { toMin, toTime, type SleepWindow } from './sleep.ts';

export type EvidenceLevel = 'strong' | 'moderate' | 'emerging';
export interface EvidenceRef { id: string; level: EvidenceLevel }

export const EVIDENCE = {
  lateDinner: { id: 'res.nutr.late-dinner', level: 'moderate' },
  mtnr1b: { id: 'res.nutr.mtnr1b-dinner', level: 'moderate' },
  tre: { id: 'res.nutr.tre', level: 'emerging' },
  lutealMeals: { id: 'res.nutr.fibre', level: 'emerging' },
} as const satisfies Record<string, EvidenceRef>;

export const RULES = {
  /** first meal: 1-2 h after waking, 90 min by default */
  firstAfterWakeMin: 90, firstMinMin: 60, firstMaxMin: 120,
  /** her pattern may stretch the first meal up to 3 h after waking */
  patternFirstMaxMin: 180,
  /** the window stays within about 10-12 h by moving the first meal inside its range */
  lenMinMin: 600, lenMaxMin: 720,
  /** logged-meal fine-tuning: days looked at, days needed, how far the pattern may move the start, the smallest difference worth acting on, buffer after her usual last meal */
  patternDays: 14, patternNeeded: 5, patternMaxShiftMin: 60, patternMinDiffMin: 30, lastBufferMin: 30,
} as const;

export interface MealTime { date: DateKey; time?: string }
export type PregnancyMode = 'off' | 'trying' | 'pregnant';

export type WhyKind = 'first' | 'last' | 'length' | 'pattern' | 'cycle';
export interface WhyItem { kind: WhyKind; key: string; vars?: Record<string, string | number>; evidence?: EvidenceRef }

export interface MealWindow {
  start: string; end: string;
  /** minutes between start and end */
  lengthMin: number;
  basis: 'default' | 'pattern';
  /** the Sleep window's own last meal (end is never later than this) */
  lastMealTime: string;
  /** what from the DNA shaped the times: the last-meal target (MTNR1B) and/or the chronotype nudge */
  dna: { lastMeal: boolean; chrono: boolean; /** the genes behind the Sleep page's last-meal target */ genes: { gene: string; genotype: string; evidence: 'strong' | 'moderate' | 'preliminary' }[] };
  why: WhyItem[];
}

export interface MealWindowInput {
  sleep: SleepWindow;
  pregnancy?: PregnancyMode;
  phase?: Phase | null;
  meals?: MealTime[];
  /** today's day key; days before it are looked at (today is still unfinished) */
  today?: DateKey;
}

const DAY = 1440;
const r15 = (m: number) => Math.round(m / 15) * 15;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const median = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); const m = s.length / 2; return s.length % 2 ? s[(s.length - 1) / 2] : (s[m - 1] + s[m]) / 2; };
const dnaSources = (s: SleepWindow['lastMeal']) => s.why.flatMap((w) => (w.kind === 'dna' ? [{ gene: w.gene, genotype: w.genotype, evidence: w.evidence }] : []));

/** Her real pattern from logged meals: median first and last meal minute of the last 14 finished days that have times, or null with fewer than 5. */
export function mealPattern(meals: MealTime[] | undefined, today: DateKey | undefined): { first: number; last: number; days: number } | null {
  if (!meals?.length || !today) return null;
  const from = addDays(today, -RULES.patternDays);
  const byDay = new Map<DateKey, number[]>();
  for (const e of meals) {
    if (!e.time || e.date >= today || e.date < from) continue;
    const m = toMin(e.time);
    if (m < 240) continue; // a night snack is not part of the pattern
    (byDay.get(e.date) ?? byDay.set(e.date, []).get(e.date)!).push(m);
  }
  if (byDay.size < RULES.patternNeeded) return null;
  const days = [...byDay.values()];
  return { first: median(days.map((d) => Math.min(...d))), last: median(days.map((d) => Math.max(...d))), days: days.length };
}

export function mealWindow(input: MealWindowInput): MealWindow | null {
  const { sleep } = input;
  if (input.pregnancy === 'trying' || input.pregnancy === 'pregnant') return null;
  const wake = toMin(sleep.wake.time);
  const lastTime = sleep.lastMeal.time;
  let endMin = toMin(lastTime);
  const rel = (m: number) => (m < wake ? m + DAY : m); // minutes on the day axis starting at waking
  const wakeRel = wake;
  endMin = rel(endMin);

  // first meal: wake + 90 min, nudged inside 1-2 h to land the length in 10-12 h
  let start = wakeRel + RULES.firstAfterWakeMin;
  if (endMin - start > RULES.lenMaxMin) start = Math.min(wakeRel + RULES.firstMaxMin, endMin - RULES.lenMaxMin);
  else if (endMin - start < RULES.lenMinMin) start = Math.max(wakeRel + RULES.firstMinMin, Math.min(start, endMin - RULES.lenMinMin));
  start = r15(start);
  let end = endMin;
  let basis: MealWindow['basis'] = 'default';

  // her logged meals fine-tune it, inside the bounds
  const pat = mealPattern(input.meals, input.today);
  let patKey: string | null = null;
  const patVars: Record<string, string | number> = {};
  if (pat) {
    const first = rel(pat.first);
    if (Math.abs(first - start) >= RULES.patternMinDiffMin) {
      const lo = Math.max(wakeRel + RULES.firstMinMin, start - RULES.patternMaxShiftMin);
      const hi = Math.max(start, Math.min(wakeRel + RULES.patternFirstMaxMin, start + RULES.patternMaxShiftMin, end - RULES.lenMinMin));
      const s = r15(clamp(first, lo, hi));
      if (s !== start) { start = s; basis = 'pattern'; patKey = 'first'; patVars.time = toTime(first); patVars.days = pat.days; }
    }
    const last = rel(pat.last);
    if (last + RULES.lastBufferMin <= end - RULES.patternMinDiffMin) {
      const e = r15(clamp(last + RULES.lastBufferMin, start + RULES.lenMinMin, end));
      if (e !== end) { end = e; basis = 'pattern'; patKey = patKey ? 'both' : 'last'; patVars.lastTime = toTime(last); patVars.days = pat.days; }
    }
  }

  const genes = dnaSources(sleep.lastMeal);
  const dnaLast = genes.length > 0;
  const chrono = sleep.lightsOut.why.some((w) => w.kind === 'chrono' && !w.faded && w.minutes !== 0);
  const why: WhyItem[] = [
    { kind: 'first', key: 'first', vars: { min: RULES.firstAfterWakeMin / 60 } },
    { kind: 'last', key: dnaLast ? 'lastDna' : 'last', vars: { h: sleep.lastMealHours, time: lastTime }, evidence: dnaLast ? EVIDENCE.mtnr1b : EVIDENCE.lateDinner },
    { kind: 'length', key: 'length', evidence: EVIDENCE.tre },
  ];
  if (chrono) why.splice(1, 0, { kind: 'first', key: 'chrono' });
  if (patKey) why.push({ kind: 'pattern', key: patKey, vars: patVars });
  if (input.phase === 'luteal') why.push({ kind: 'cycle', key: 'luteal', evidence: EVIDENCE.lutealMeals });

  return { start: toTime(start), end: toTime(end), lengthMin: end - start, basis, lastMealTime: lastTime, dna: { lastMeal: dnaLast, chrono, genes }, why };
}
