import type { CycleDay, DateKey } from './db/entities.ts';
import { LUTEAL_DAYS, phaseOn, STALE_AFTER_DAYS, type CycleModel, type Phase } from './cycle.ts';
import { addDays, parseDate } from './recurrence.ts';
import { compare, MIN_DIFF, MIN_GROUP, strengthOf, type NightRow, type Strength } from './sleep-insights.ts';

/**
 * Cycle pattern insights: what keeps coming back at the same point of her cycle, and how her sleep differs by phase. Plain
 * correlation in HER logs, never proof; the strength words are the sleep-insights ones (weak / moderate / clear). Pure, no I/O.
 *
 * Symptoms: a cycle counts when she logged anything on at least one of its days (so an unlogged day is "unknown", not "none", but
 * a tracked cycle without the symptom is a miss). A 3-day window of cycle days is shown only when at least MIN_CYCLES tracked
 * cycles reached it and the symptom was logged in it in at least MIN_HITS of them. Strength by how often it came back.
 */
export const MIN_CYCLES = 3;
export const MIN_HITS = 2;
export const WINDOW = 3;
export const MAX_PATTERNS = 3;

export interface SymptomPattern { symptom: string; /** first and last cycle day of the days it was logged in the window */ from: number; to: number; hits: number; cycles: number; strength: Strength; phase: Phase }

interface Cycle { start: DateKey; /** days of this cycle that are known (finished: its length, current: up to today) */ days: number }

/** The cycles to look at: every logged start with a plausible length (the current one only up to today). Dropped: a stale or never-ending one. */
export function cyclesOf(m: CycleModel): Cycle[] {
  const out: Cycle[] = [];
  m.starts.forEach((start, i) => {
    const next = m.starts[i + 1];
    const days = next ? (parseDate(next) - parseDate(start)) : (parseDate(m.today) - parseDate(start)) + 1;
    if (days >= 1 && days <= STALE_AFTER_DAYS) out.push({ start, days });
  });
  return out;
}

/** Phase of cycle day `day` in a cycle `length` long with a period of `periodDays`, same rule as the engine (ovulation = next start - 14). */
export function phaseOfDay(day: number, length: number, periodDays: number): Phase {
  const o = length - LUTEAL_DAYS + 1;
  return day <= periodDays ? 'menstrual' : Math.abs(day - o) <= 1 ? 'ovulatory' : day < o ? 'follicular' : 'luteal';
}

export const patternStrength = (hits: number, cycles: number): Strength | undefined => {
  const rate = hits / cycles;
  if (hits < MIN_HITS || cycles < MIN_CYCLES || rate < 0.5) return undefined;
  return hits >= 4 && rate >= 0.8 ? 'clear' : hits >= 3 && rate >= 0.6 ? 'moderate' : 'weak';
};

/** Recurring symptoms by cycle day, strongest first, at most MAX_PATTERNS, one window per symptom. Empty = show nothing. */
export function symptomPatterns(m: CycleModel, days: CycleDay[]): SymptomPattern[] {
  const cycles = cyclesOf(m);
  const logged = days.filter((d) => !d.deletedAt);
  if (cycles.length < MIN_CYCLES) return [];
  // per cycle: cycle day -> symptoms, and whether she logged anything in it at all
  const perCycle = cycles.map((c) => {
    const bySym = new Map<string, Set<number>>();
    let any = false;
    for (const d of logged) {
      const n = (parseDate(d.date) - parseDate(c.start)) + 1;
      if (n < 1 || n > c.days) continue;
      any = true;
      for (const s of d.symptoms) { if (!bySym.has(s)) bySym.set(s, new Set()); bySym.get(s)!.add(n); }
    }
    return { ...c, bySym, any };
  });
  const tracked = perCycle.filter((c) => c.any);
  if (tracked.length < MIN_CYCLES) return [];
  const symptoms = new Set<string>(); for (const c of tracked) for (const s of c.bySym.keys()) symptoms.add(s);
  const out: SymptomPattern[] = [];
  const maxDay = Math.max(...tracked.map((c) => c.days));
  for (const symptom of symptoms) {
    let best: { from: number; to: number; hits: number; cycles: number } | undefined;
    for (let a = 1; a <= maxDay; a++) {
      const reached = tracked.filter((c) => c.days >= a + WINDOW - 1); // the whole window happened in this cycle
      if (reached.length < MIN_CYCLES) break;
      const hitDays: number[] = []; let hits = 0;
      for (const c of reached) {
        const s = c.bySym.get(symptom);
        const inWin = s ? [...s].filter((n) => n >= a && n < a + WINDOW) : [];
        if (inWin.length) { hits++; hitDays.push(...inWin); }
      }
      const cand = { from: Math.min(...hitDays, a + WINDOW), to: Math.max(...hitDays, 0), hits, cycles: reached.length };
      if (hits >= MIN_HITS && (!best || hits > best.hits || (hits === best.hits && hits / cand.cycles > best.hits / best.cycles))) best = cand;
    }
    const strength = best && patternStrength(best.hits, best.cycles);
    if (!best || !strength) continue;
    const mid = Math.round((best.from + best.to) / 2);
    out.push({ symptom, ...best, strength, phase: phaseOfDay(mid, m.cycleLength, m.periodLength) });
  }
  const rank = { clear: 3, moderate: 2, weak: 1 } as const;
  return out.sort((x, y) => rank[y.strength] - rank[x.strength] || y.hits / y.cycles - x.hits / x.cycles || y.hits - x.hits || x.from - y.from).slice(0, MAX_PATTERNS);
}

/* ---------- sleep by phase ---------- */
export interface SleepPhaseLink { phase: Phase; metric: 'duration' | 'quality'; effect: 'helps' | 'hurts'; /** minutes or points, in this phase minus the other phases */ diff: number; nIn: number; nOut: number; strength: Strength; d: number }

/**
 * How her nights in one phase differ from her nights in the other phases (the evening before, like the sleep insights). Same minimum
 * group size, effect size and smallest difference as the sleep insights. Only the strongest phase is returned (or none).
 */
export function sleepByPhase(m: CycleModel, rows: Pick<NightRow, 'date' | 'durationMin' | 'quality'>[]): SleepPhaseLink | null {
  if (m.starts.length < 2) return null;
  const phased = rows.map((r) => ({ r, p: phaseOn(m, addDays(r.date, -1))?.phase })).filter((x): x is { r: typeof x.r; p: Phase } => !!x.p);
  let best: SleepPhaseLink | null = null;
  for (const phase of ['menstrual', 'follicular', 'ovulatory', 'luteal'] as const) {
    for (const metric of ['duration', 'quality'] as const) {
      const inP: number[] = [], out: number[] = [];
      for (const { r, p } of phased) {
        const v = metric === 'duration' ? r.durationMin : r.quality;
        if (v == null) continue;
        (p === phase ? inP : out).push(v);
      }
      if (inP.length < MIN_GROUP || out.length < MIN_GROUP) continue;
      const c = compare(inP, out);
      const strength = c && strengthOf(c.d);
      if (!c || !strength || Math.abs(c.diff) < MIN_DIFF[metric]) continue;
      if (!best || Math.abs(c.d) > Math.abs(best.d)) best = { phase, metric, effect: c.diff > 0 ? 'helps' : 'hurts', diff: c.diff, nIn: inP.length, nOut: out.length, strength, d: c.d };
    }
  }
  return best;
}

/* ---------- PMS heads-up ---------- */
/** The heads-up starts this many days before the usual start of the symptom. */
export const HEADS_UP_DAYS = 2;

export interface HeadsUp { symptom: string; /** 1 = tomorrow, 2 = in two days (0 = today) */ inDays: number; strength: Strength; /** once per cycle per symptom: cycle start + symptom */ key: string }

/**
 * One gentle note before a symptom that reliably comes in the second half of her cycle (same patterns, same thresholds and strength as
 * the Cycle page): shown 1-2 days before the first day of its window, until dismissed. Not while bleeding, and nothing for an
 * early-cycle pattern (cramps on day 1). `dismissed` holds the keys already seen or dismissed.
 */
export function pmsHeadsUp(m: CycleModel, patterns: SymptomPattern[], dismissed: ReadonlySet<string>): HeadsUp | null {
  if (m.starts.length === 0) return null;
  const startIdx = m.starts.filter((s) => s <= m.today).length - 1;
  if (startIdx < 0) return null;
  const start = m.starts[startIdx];
  const today = (parseDate(m.today) - parseDate(start)) + 1;
  if (today > STALE_AFTER_DAYS || phaseOn(m, m.today)?.phase === 'menstrual') return null;
  for (const p of patterns) {
    if (p.phase !== 'luteal') continue;
    const inDays = p.from - today;
    const key = `${start}:${p.symptom}`;
    if (inDays >= 0 && inDays <= HEADS_UP_DAYS && !dismissed.has(key)) return { symptom: p.symptom, inDays, strength: p.strength, key };
  }
  return null;
}
