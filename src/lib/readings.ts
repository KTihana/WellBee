/**
 * Home readings (pure): blood pressure and blood sugar she measures herself. Language-free: returns ids and numbers, the screens turn them into words.
 *
 * Blood pressure categories follow the 2017 ACC/AHA guideline (the same numbers apply to home readings):
 *   normal < 120 and < 80 | elevated 120-129 and < 80 | stage 1 130-139 or 80-89 | stage 2 >= 140 or >= 90 | crisis 180 and/or 120 or more (ACC/AHA: higher than 180/120).
 *   Source: Whelton PK et al., 2017 ACC/AHA High Blood Pressure Guideline, Hypertension 2018;71:e13. Home average >= 130/80 counts as raised.
 * Blood sugar (mmol/L) follows ADA Standards of Care (fasting: normal < 5.6, prediabetes range 5.6-6.9, diabetes range >= 7.0) and WHO / ADA for 2 h after
 *   eating or a random check (< 7.8 normal, 7.8-11.0 raised, >= 11.1 diabetes range). Low: < 3.9 low, < 3.0 very low (ADA level 2). Very high: >= 16.7 (300 mg/dL).
 *   These are screening ranges for adults without a diagnosis, never a diagnosis; a person treated for diabetes has her own targets.
 */
import type { DateKey, GlucoseContext, HomeReading } from './db/entities.ts';
import { addDays } from './recurrence.ts';

export type BpCategory = 'normal' | 'elevated' | 'stage1' | 'stage2' | 'crisis';
export type SugarCategory = 'low' | 'normal' | 'raised' | 'high';
export type ReadingKind = HomeReading['kind'];
export type SimpleKind = 'pulse' | 'temp';
/** Single-number readings: unit, plausible typing range (only stops typos) and decimals. No categories: these are just kept and shown. */
export const SIMPLE: Record<SimpleKind, { unit: string; limits: readonly [number, number]; dp: number }> = {
  pulse: { unit: 'bpm', limits: [25, 220], dp: 0 },
  temp: { unit: '°C', limits: [30, 43], dp: 1 },
};
export const isSimple = (k: ReadingKind): k is SimpleKind => k in SIMPLE;
/** The kinds in the picker, the common two first. */
export const READING_KINDS: readonly ReadingKind[] = ['bp', 'glucose', 'pulse', 'temp'];
export const GLUCOSE_CONTEXTS: readonly GlucoseContext[] = ['fasting', 'before', 'after', 'random'];

export const BP_SOURCES = [{ label: '2017 ACC/AHA High Blood Pressure Guideline (Hypertension)', url: 'https://www.ahajournals.org/doi/10.1161/HYP.0000000000000065' }, { label: 'American Heart Association: understanding blood pressure readings', url: 'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings' }];
export const SUGAR_SOURCES = [{ label: 'American Diabetes Association: Standards of Care, diagnosis and classification', url: 'https://diabetesjournals.org/care/issue/48/Supplement_1' }, { label: 'WHO: definition and diagnosis of diabetes mellitus', url: 'https://www.who.int/publications/i/item/definition-and-diagnosis-of-diabetes-mellitus-and-intermediate-hyperglycaemia' }];

export function bpCategory(sys: number, dia: number): BpCategory {
  if (sys >= 180 || dia >= 120) return 'crisis';
  if (sys >= 140 || dia >= 90) return 'stage2';
  if (sys >= 130 || dia >= 80) return 'stage1';
  if (sys >= 120) return 'elevated';
  return 'normal';
}

/** The calm "contact a doctor" line is shown for these only. */
export const bpVeryHigh = (sys: number, dia: number) => bpCategory(sys, dia) === 'crisis';

export function sugarCategory(mmol: number, context: GlucoseContext): SugarCategory {
  if (mmol < 3.9) return 'low';
  if (context === 'fasting' || context === 'before') return mmol >= 7 ? 'high' : mmol >= 5.6 ? 'raised' : 'normal';
  return mmol >= 11.1 ? 'high' : mmol >= 7.8 ? 'raised' : 'normal'; // 2 h after eating, or random
}
export const sugarVeryOff = (mmol: number) => mmol < 3 || mmol >= 16.7;

/** Readings of one kind, newest first (date, then time, then creation). Removed ones are left out. */
export function ofKind(list: HomeReading[], kind: ReadingKind): HomeReading[] {
  return list.filter((r) => r.kind === kind && !r.deletedAt && (kind === 'bp' ? r.sys && r.dia : kind === 'glucose' ? r.mmol : r.value))
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.createdAt.localeCompare(a.createdAt));
}

/** The rows of a card's list: the readings before the latest one (the latest is the big value above), newest first. */
export const earlierReadings = <T,>(list: readonly T[], n = 3): T[] => list.slice(1, 1 + n);

export interface Avg { n: number; sys?: number; dia?: number; pulse?: number; mmol?: number; value?: number }
const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
/** Average of the readings of the last `days` days (today included). Fewer than 2 readings: no average (one number is not an average). Glucose: only readings of one `context`. */
export function average(list: HomeReading[], kind: ReadingKind, today: DateKey, days: number, context?: GlucoseContext): Avg | null {
  const from = addDays(today, -(days - 1));
  const l = ofKind(list, kind).filter((r) => r.date >= from && r.date <= today && (kind === 'bp' || !context || r.context === context));
  if (l.length < 2) return null;
  if (kind === 'bp') {
    const p = l.filter((r) => r.pulse);
    return { n: l.length, sys: Math.round(mean(l.map((r) => r.sys!))), dia: Math.round(mean(l.map((r) => r.dia!))), pulse: p.length >= 2 ? Math.round(mean(p.map((r) => r.pulse!))) : undefined };
  }
  if (isSimple(kind)) return { n: l.length, value: round(mean(l.map((r) => r.value!)), SIMPLE[kind].dp) };
  return { n: l.length, mmol: round(mean(l.map((r) => r.mmol!)), 1) };
}

/** One point per day for the chart (the day's mean), oldest first. `value` picks what is plotted. */
export function dailySeries(list: HomeReading[], kind: ReadingKind, pick: (r: HomeReading) => number | undefined, today: DateKey, days: number, context?: GlucoseContext): { date: DateKey; value: number }[] {
  const from = addDays(today, -(days - 1));
  const by = new Map<DateKey, number[]>();
  for (const r of ofKind(list, kind)) {
    if (r.date < from || r.date > today || (kind === 'glucose' && context && r.context !== context)) continue;
    const v = pick(r); if (v) by.set(r.date, [...(by.get(r.date) ?? []), v]);
  }
  return [...by].map(([date, v]) => ({ date, value: round(mean(v), kind === 'glucose' ? 1 : isSimple(kind) ? SIMPLE[kind].dp : 0) })).sort((a, b) => a.date.localeCompare(b.date));
}

/** The blood sugar context she measures most in the last 30 days (a tie goes to the more recent): the averages and the chart are about that one, so fasting and after-meal numbers are never mixed. */
export function mainContext(list: HomeReading[], today: DateKey): GlucoseContext | undefined {
  const from = addDays(today, -29);
  const l = ofKind(list, 'glucose').filter((r) => r.date >= from && r.date <= today);
  const n = new Map<GlucoseContext, number>();
  for (const r of l) if (r.context) n.set(r.context, (n.get(r.context) ?? 0) + 1);
  let best: GlucoseContext | undefined;
  for (const r of l) if (r.context && (best === undefined || n.get(r.context)! > n.get(best)!)) best = r.context; // newest first: the first of the top count wins
  return best;
}

/** Parse what was typed ("5,4" or "5.4"); null when it is not a usable number. */
export const parseNum = (s: string): number | null => { const n = Number(s.trim().replace(',', '.')); return s.trim() !== '' && Number.isFinite(n) ? n : null; };
/** Plausible ranges: they only stop typos (a missing digit), they are not medical limits. */
export const BP_LIMITS = { sys: [60, 260], dia: [30, 160], pulse: [30, 220] } as const;
export const SUGAR_LIMITS = [0.5, 40] as const;
export const inRange = (n: number | null, [lo, hi]: readonly [number, number] | readonly number[]) => n !== null && n >= lo && n <= hi;

/** Glucose context by time of day: before 10:00 fasting, otherwise a random check. */
export const defaultContext = (hour: number): GlucoseContext => (hour < 10 ? 'fasting' : 'random');

/** Waist-to-hip ratio from the two tape measures (cm), 2 decimals; null unless both are plausible. Shown as a plain number: the WHO category cut-offs were not verified against the report text, so none is shown. */
export function waistHipRatio(waistCm?: number, hipsCm?: number): number | null {
  if (!waistCm || !hipsCm || waistCm < 40 || waistCm > 250 || hipsCm < 50 || hipsCm > 250) return null;
  return Math.round((waistCm / hipsCm) * 100) / 100;
}
/** Pulse readings by context: resting (morning) ones have their own trend. */
export const pulseOf = (list: HomeReading[], resting: boolean): HomeReading[] => ofKind(list, 'pulse').filter((r) => !!r.resting === resting);
