import type { DateKey } from './db/entities.ts';
import { addDays, parseDate } from './recurrence.ts';

/**
 * Cycle engine: the one source of truth for period prediction and phase maths. Pure (no clock, no storage): every function
 * takes the model, built from the logged periods and "today". Natural cycle only; no BBT / LH. All day arithmetic is on
 * calendar days (UTC epoch days via recurrence.ts), so DST and month edges never shift anything.
 *
 *  - cycle length: median of the last 6 plausible gaps between period starts (15..60 days), default 28 with fewer than 2, clamped 21..45
 *  - period length: median of the last 6 finished periods (2..10 days), default 5
 *  - next period = last start + cycle length; ovulation = next start - 14; fertile window = ovulation -5 ... +1
 *  - phases: menstrual (period days), ovulatory (ovulation -1 ... +1), follicular (between), luteal (after)
 */
export type Phase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
export interface PeriodSpan { start: DateKey; end?: DateKey }

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;
export const MIN_CYCLE_LENGTH = 21;
export const MAX_CYCLE_LENGTH = 45;
export const LUTEAL_DAYS = 14;
/** An unfinished period still counts as ongoing for this many days. */
export const MAX_OPEN_PERIOD_DAYS = 10;
/** Past this many days since the last start the cycle is "unknown" again (no phase, no "N days late"). */
export const STALE_AFTER_DAYS = 60;

const RECENT = 6;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y); const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const diff = (a: DateKey, b: DateKey) => parseDate(a) - parseDate(b);

/** Days between period starts that look like real cycles (a 3-day gap is a double entry, a 90-day one a missed log). */
export function cycleGaps(starts: DateKey[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < starts.length; i++) { const g = diff(starts[i], starts[i - 1]); if (g >= 15 && g <= 60) out.push(g); }
  return out;
}

/** Typical cycle length: median of the last 6 plausible cycles; `fallback` (default 28) with fewer than 2. Always 21..45. */
export function estimateCycleLength(starts: DateKey[], fallback = DEFAULT_CYCLE_LENGTH): number {
  const gaps = cycleGaps(starts).slice(-RECENT);
  const n = gaps.length < 2 ? fallback : median(gaps);
  return clamp(Math.round(n), MIN_CYCLE_LENGTH, MAX_CYCLE_LENGTH);
}

/** Typical period length from finished periods (median of the last 6), default 5. Always 2..10. */
export function estimatePeriodLength(periods: PeriodSpan[]): number {
  const lens = periods.filter((p) => p.end && p.end >= p.start).map((p) => diff(p.end!, p.start) + 1).filter((n) => n <= MAX_OPEN_PERIOD_DAYS).slice(-RECENT);
  return lens.length ? clamp(Math.round(median(lens)), 2, MAX_OPEN_PERIOD_DAYS) : DEFAULT_PERIOD_LENGTH;
}

export interface ResolvedPeriod { start: DateKey; end: DateKey; /** not finished yet and still within the open window */ ongoing: boolean; /** the end date was logged */ logged: boolean }
export interface CycleModel {
  today: DateKey;
  /** sorted, unique, as logged */
  starts: DateKey[];
  periods: ResolvedPeriod[];
  cycleLength: number;
  periodLength: number;
  /** at least 2 plausible cycles behind the length (otherwise it is the default / setup value) */
  learned: boolean;
}

export interface ModelOptions { defaultCycleLength?: number }

/** Build the model from logged periods (soft-deleted ones filtered out by the caller). Safe with no data, unsorted or duplicate input. */
export function buildModel(input: PeriodSpan[], today: DateKey, opts: ModelOptions = {}): CycleModel {
  const byStart = new Map<DateKey, PeriodSpan>();
  for (const p of input) if (!byStart.has(p.start) || (p.end && !byStart.get(p.start)!.end)) byStart.set(p.start, p);
  const spans = [...byStart.values()].sort((a, b) => a.start.localeCompare(b.start));
  const starts = spans.map((p) => p.start);
  const cycleLength = estimateCycleLength(starts, opts.defaultCycleLength);
  const periodLength = estimatePeriodLength(spans);
  const periods: ResolvedPeriod[] = spans.map((p, i) => {
    const next = starts[i + 1];
    const cap = next ? addDays(next, -1) : undefined;
    if (p.end && p.end >= p.start) return { start: p.start, end: cap && p.end > cap ? cap : p.end, ongoing: false, logged: true };
    const ongoing = !next && p.start <= today && diff(today, p.start) < MAX_OPEN_PERIOD_DAYS;
    let end = ongoing && today > addDays(p.start, periodLength - 1) ? today : addDays(p.start, periodLength - 1);
    if (cap && end > cap) end = cap;
    return { start: p.start, end, ongoing, logged: false };
  });
  return { today, starts, periods, cycleLength, periodLength, learned: cycleGaps(starts).length >= 2 };
}

export const hasData = (m: CycleModel) => m.starts.some((s) => s <= m.today);

/** The latest logged period start on or before `date`. */
function anchorIndex(m: CycleModel, date: DateKey): number {
  let idx = -1;
  for (let i = 0; i < m.starts.length; i++) if (m.starts[i] <= date) idx = i;
  return idx;
}
const lastIndex = (m: CycleModel) => anchorIndex(m, m.today);

/** Cycle day (1 = first day of bleeding) of `date`, or null before the first period. Keeps counting when the period is late. */
export function cycleDay(m: CycleModel, date: DateKey): number | null {
  const i = anchorIndex(m, date);
  return i < 0 ? null : diff(date, m.starts[i]) + 1;
}

/** Predicted start of the next period (last start + cycle length); null without data. */
export function nextPeriodStart(m: CycleModel): DateKey | null {
  const i = lastIndex(m);
  return i < 0 ? null : addDays(m.starts[i], m.cycleLength);
}
/** Estimated ovulation of the next / current cycle: next start - 14. */
export function ovulationDate(m: CycleModel): DateKey | null {
  const n = nextPeriodStart(m);
  return n ? addDays(n, -LUTEAL_DAYS) : null;
}
/** Fertile window of the next / current cycle: ovulation -5 ... +1. */
export function fertileWindow(m: CycleModel): { start: DateKey; end: DateKey } | null {
  const o = ovulationDate(m);
  return o ? { start: addDays(o, -5), end: addDays(o, 1) } : null;
}

export type PeriodStatus =
  | { kind: 'none' }
  | { kind: 'on'; day: number }
  | { kind: 'upcoming'; inDays: number }
  | { kind: 'today' }
  | { kind: 'late'; days: number };

/** What to say about the period right now: day N of it, in N days, expected today, or N days late. */
export function periodStatus(m: CycleModel): PeriodStatus {
  const i = lastIndex(m);
  if (i < 0) return { kind: 'none' };
  const p = m.periods[i];
  if (p.ongoing || (p.end >= m.today)) return { kind: 'on', day: diff(m.today, p.start) + 1 };
  if (diff(m.today, p.start) + 1 > STALE_AFTER_DAYS) return { kind: 'none' };
  const d = diff(addDays(m.starts[i], m.cycleLength), m.today);
  return d > 0 ? { kind: 'upcoming', inDays: d } : d === 0 ? { kind: 'today' } : { kind: 'late', days: -d };
}
/** Currently bleeding (a period that started and is not over). */
export const onPeriod = (m: CycleModel) => periodStatus(m).kind === 'on';
/** The unfinished period she can end now, if any. */
export function openPeriod(m: CycleModel): ResolvedPeriod | null {
  const p = m.periods[lastIndex(m)];
  return p && p.ongoing && !p.logged ? p : null;
}

export interface DayInfo {
  date: DateKey;
  day: number;
  phase: Phase;
  /** length of the cycle this day belongs to (logged length for finished cycles, the estimate otherwise) */
  cycleLength: number;
  fertile: boolean;
  ovulation: boolean;
  /** bleeding day she logged (or is logging now) */
  period: boolean;
  /** bleeding day predicted from history */
  predictedPeriod: boolean;
  /** the day is in the future or beyond what she logged */
  predicted: boolean;
}

interface Anchor { start: DateKey; length: number; periodDays: number; projected: boolean }

/** Which cycle a date belongs to: a logged one, or one projected from the last start. */
function anchorFor(m: CycleModel, date: DateKey): Anchor | null {
  const i = anchorIndex(m, date);
  if (i < 0) return null;
  const start = m.starts[i];
  const next = m.starts[i + 1];
  const p = m.periods[i];
  const periodDays = p.logged || !p.ongoing ? diff(p.end, p.start) + 1 : Math.max(m.periodLength, diff(p.end, p.start) + 1);
  if (next) return { start, length: diff(next, start), periodDays, projected: false };
  const L = m.cycleLength;
  const nextStart = addDays(start, L);
  // future dates after a not-yet-late next start: repeat the cycle. Late: the cycle just keeps going (luteal).
  if (date >= nextStart && nextStart > m.today) {
    const k = Math.floor(diff(date, start) / L);
    return { start: addDays(start, k * L), length: L, periodDays: m.periodLength, projected: true };
  }
  return { start, length: L, periodDays, projected: false };
}

/** Phase and flags of any date, past or future; null before the first logged period or when the last one is long ago. */
export function phaseOn(m: CycleModel, date: DateKey): DayInfo | null {
  const a = anchorFor(m, date);
  if (!a) return null;
  const day = diff(date, a.start) + 1;
  if (day > STALE_AFTER_DAYS) return null;
  const o = a.length - LUTEAL_DAYS + 1; // ovulation = next start - 14, as a cycle day
  const bleeding = day <= a.periodDays;
  const phase: Phase = bleeding ? 'menstrual' : Math.abs(day - o) <= 1 ? 'ovulatory' : day < o ? 'follicular' : 'luteal';
  const projected = a.projected || date > m.today;
  return {
    date, day, phase, cycleLength: a.length,
    fertile: day >= o - 5 && day <= o + 1 && day <= a.length, ovulation: day === o,
    period: bleeding && !projected, predictedPeriod: bleeding && projected,
    predicted: projected,
  };
}

/** Day info for every date in [from, to] with data (dates before the first period are skipped). */
export function predictedDays(m: CycleModel, from: DateKey, to: DateKey): DayInfo[] {
  const out: DayInfo[] = [];
  for (let i = 0, n = diff(to, from); i <= n; i++) {
    const info = phaseOn(m, addDays(from, i));
    if (info) out.push(info);
  }
  return out;
}

export interface CycleLayout {
  /** cycle day today */
  day: number;
  /** ring length: the cycle length, or the day count when the period is late */
  length: number;
  cycleLength: number;
  periodDays: number;
  ovulationDay: number;
  fertileFrom: number;
  fertileTo: number;
}
/** The current cycle laid out in days, for drawing the ring. */
export function cycleLayout(m: CycleModel): CycleLayout | null {
  const a = anchorFor(m, m.today);
  const info = phaseOn(m, m.today);
  if (!a || !info) return null;
  const o = a.length - LUTEAL_DAYS + 1;
  return { day: info.day, length: Math.max(a.length, info.day), cycleLength: a.length, periodDays: a.periodDays, ovulationDay: o, fertileFrom: o - 5, fertileTo: Math.min(o + 1, a.length) };
}

export interface PhaseRange { phase: Phase; from: number; to: number }
/** The four phases as cycle-day ranges of the current cycle (menstrual 1..period, follicular, ovulation -1..+1, luteal to the end). */
export function phaseRanges(l: CycleLayout): PhaseRange[] {
  const o = l.ovulationDay, last = l.cycleLength;
  return [
    { phase: 'menstrual', from: 1, to: l.periodDays },
    { phase: 'follicular', from: l.periodDays + 1, to: Math.max(l.periodDays + 1, o - 2) },
    { phase: 'ovulatory', from: Math.max(l.periodDays + 2, o - 1), to: Math.min(last, o + 1) },
    { phase: 'luteal', from: Math.min(last, o + 2), to: last },
  ];
}
