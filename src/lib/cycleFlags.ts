import type { DateKey } from './db/entities.ts';
import { cycleGaps, type CycleModel, type ResolvedPeriod } from './cycle.ts';
import { addDays, parseDate } from './recurrence.ts';

/**
 * Cycle health flags: gentle "worth a look" notes from the logged periods and days. Pure (no clock, no storage); the model carries "today".
 * Thresholds: docs/evidence res.cycle.figo-normal (24-38 days, spread about 7-9, we use > 8), res.cycle.vital-sign (> 90 days; period > 7 days), res.cycle.dysmenorrhea.
 * Nothing here is a diagnosis. Each flag only says what the log shows; the page words it softly and always points to the doctor or a lab.
 *
 *  - irregular: spread (longest - shortest) of the last 6 cycles > 8 days (needs 3 cycles), or 2 of the last 3 cycles shorter than 24 / longer than 38 days (FIGO normal range)
 *  - missed: more than 90 days since the last period started (not while pregnant)
 *  - heavy: flow "very heavy" on 2+ days of one of the last 3 periods, or a period longer than 7 days -> suggest a ferritin test
 *  - pain: cramps on most days (more than half, at least 3) of 2+ of the last 3 periods, together with the heavy flag
 */
export type CycleFlagKind = 'irregular' | 'missed' | 'heavy' | 'pain';
export interface CycleFlag {
  kind: CycleFlagKind;
  /** irregular: which rule fired. heavy: which one(s). */
  reason?: 'spread' | 'short' | 'long' | 'flow' | 'length';
  /** numbers the wording uses: shortest / longest recent cycle, days since the last start, longest period */
  facts: { min?: number; max?: number; days?: number; periodDays?: number };
  /** the lab test to suggest (links to Labs) */
  suggestLab?: 'ferritin';
}
export interface FlagDay { date: DateKey; flow?: number; symptoms: string[] }

export const IRREGULAR_SPREAD_DAYS = 8;
export const SHORT_CYCLE_DAYS = 24;
export const LONG_CYCLE_DAYS = 38;
export const MISSED_AFTER_DAYS = 90;
export const HEAVY_FLOW_DAYS = 2;
export const LONG_PERIOD_DAYS = 7;
const RECENT_PERIODS = 3;
const diff = (a: DateKey, b: DateKey) => parseDate(a) - parseDate(b);

function irregular(m: CycleModel): CycleFlag | null {
  const gaps = cycleGaps(m.starts).slice(-6);
  if (gaps.length >= 3) {
    const min = Math.min(...gaps), max = Math.max(...gaps);
    if (max - min > IRREGULAR_SPREAD_DAYS) return { kind: 'irregular', reason: 'spread', facts: { min, max } };
  }
  const last = gaps.slice(-RECENT_PERIODS);
  if (last.length >= 2) {
    const short = last.filter((g) => g < SHORT_CYCLE_DAYS).length, long = last.filter((g) => g > LONG_CYCLE_DAYS).length;
    const min = Math.min(...last), max = Math.max(...last);
    if (short >= 2) return { kind: 'irregular', reason: 'short', facts: { min, max } };
    if (long >= 2) return { kind: 'irregular', reason: 'long', facts: { min, max } };
  }
  return null;
}

function missed(m: CycleModel): CycleFlag | null {
  const last = m.starts.filter((s) => s <= m.today).pop();
  if (!last) return null;
  const days = diff(m.today, last);
  return days > MISSED_AFTER_DAYS ? { kind: 'missed', facts: { days } } : null;
}

/** The last periods that have started, newest last; unlogged ends only count while ongoing (a guessed end says nothing about length). */
const recent = (m: CycleModel): ResolvedPeriod[] => m.periods.filter((p) => p.start <= m.today).slice(-RECENT_PERIODS);
const lengthOf = (p: ResolvedPeriod) => diff(p.end, p.start) + 1;
const dates = (p: ResolvedPeriod) => Array.from({ length: lengthOf(p) }, (_, i) => addDays(p.start, i));

function heavy(m: CycleModel, days: FlagDay[]): CycleFlag | null {
  const byDate = new Map(days.map((d) => [d.date, d]));
  let flow = false, longest = 0;
  for (const p of recent(m)) {
    if (dates(p).filter((d) => byDate.get(d)?.flow === 4).length >= HEAVY_FLOW_DAYS) flow = true;
    if ((p.logged || p.ongoing) && lengthOf(p) > LONG_PERIOD_DAYS) longest = Math.max(longest, lengthOf(p));
  }
  if (!flow && !longest) return null;
  return { kind: 'heavy', reason: flow ? 'flow' : 'length', facts: longest ? { periodDays: longest } : {}, suggestLab: 'ferritin' };
}

function pain(m: CycleModel, days: FlagDay[]): CycleFlag | null {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const bad = recent(m).filter((p) => {
    const n = dates(p).filter((d) => byDate.get(d)?.symptoms.includes('cramps')).length;
    return n >= 3 && n * 2 > lengthOf(p);
  });
  return bad.length >= 2 ? { kind: 'pain', facts: {} } : null;
}

/** All flags that fire, in the order the page shows them. `pregnant`: tracking is paused, so nothing fires. */
export function cycleFlags(m: CycleModel, days: FlagDay[], opts: { pregnant?: boolean } = {}): CycleFlag[] {
  if (opts.pregnant || !m.starts.length) return [];
  const h = heavy(m, days);
  const out: (CycleFlag | null)[] = [missed(m), irregular(m), h, h ? pain(m, days) : null];
  return out.filter((f): f is CycleFlag => !!f);
}
