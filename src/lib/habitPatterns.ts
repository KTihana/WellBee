import type { DateKey, Dream, FoodLogEntry, HomeReading, MoodEntry, PracticeSession, SleepEntry, CycleDay } from './db/entities.ts';
import type { HabitEntry } from './db/habit-entities.ts';
import { isCaffeinated } from './caffeine.ts';
import { addDays } from './recurrence.ts';
import { entryMinutes, toMin } from './sleep.ts';
import { STRESS_HIGH_FROM, stressOf } from './stress.ts';
import { ODD_DAY_TAGS } from './habits.ts';
import type { MindRec } from './db/mind-entities.ts';

/**
 * Gentle patterns (pure). "On days after X, did Y look different?" Plain counts from HER logs only: no significance, no causation.
 * A habit on day D is compared with the night after it (D+1: sleep, dreams) and the next day (mood, stress, pulse, cycle symptoms).
 * Rules: at least MIN_N days with AND without the habit for that outcome; the difference must be big enough to be worth a line;
 * days tagged travel / sick / party / exam / night shift / other are left out; per habit only its strongest outcome; at most MAX_PATTERNS.
 */
export const MIN_N = 5;
export const MAX_PATTERNS = 3;
export const LOOKBACK_DAYS = 90;
/** Smallest differences worth a line. */
export const MIN_DIFF = { sleepMin: 30, pulse: 3, symptoms: 1, rate: 0.2 } as const;
/** Caffeine counts as "late" from this time. */
export const CAFFEINE_LATE_FROM = '14:00';

export type PatternHabit = 'cannabis' | 'alcohol' | 'caffeineLate' | 'screens' | 'cold' | 'meditation' | FocusFactor;
export type PatternOutcome = 'sleep' | 'dreams' | 'lowMood' | 'stressed' | 'pulse' | 'symptoms' | 'lowFocus';
/** Focus is compared with the SAME day: the night before (short sleep), caffeine and a workout that day, and the cycle phase. Cannabis and the other habits above use the next day, like the other outcomes. */
export type FocusFactor = 'shortSleep' | 'caffeine' | 'workout' | 'luteal';
export const FOCUS_FACTORS: readonly FocusFactor[] = ['shortSleep', 'caffeine', 'workout', 'luteal'];
/** A night shorter than this counts as a short night for the focus pattern. */
export const SHORT_NIGHT_MIN = 6.5 * 60;
export const PATTERN_HABITS: readonly Exclude<PatternHabit, FocusFactor>[] = ['cannabis', 'alcohol', 'caffeineLate', 'screens', 'cold', 'meditation'];
export const PATTERN_OUTCOMES: readonly PatternOutcome[] = ['sleep', 'dreams', 'lowMood', 'stressed', 'pulse', 'symptoms', 'lowFocus'];

/** `value` = the average (sleep minutes, bpm, symptoms) or `hits` of `n` (a rate). */
export interface Group { n: number; value?: number; hits?: number }
export interface Pattern { habit: PatternHabit; outcome: PatternOutcome; withHabit: Group; without: Group; score: number }

export interface PatternInput {
  today: DateKey;
  /** Mind focus taps (kind 'focus', level 1-5; 1-2 = foggy or scattered); optional */ focus?: MindRec[]; /** workouts (for the focus pattern); optional */ workouts?: { date: DateKey; deletedAt?: unknown }[]; /** cycle phase of a day (for the focus pattern); optional */ phaseOf?: (d: DateKey) => string | undefined;
  habits: HabitEntry[]; /** Mind practices (cold shower, meditation); optional */ practice?: PracticeSession[]; sleep: SleepEntry[]; dreams: Dream[]; mood: MoodEntry[]; readings: HomeReading[]; cycleDays: CycleDay[]; food: FoodLogEntry[];
}

const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]) => l.filter((x) => !x.deletedAt);
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const round1 = (n: number) => Math.round(n * 10) / 10;
const lateTime = (t?: string) => !!t && toMin(t) >= toMin(CAFFEINE_LATE_FROM) && toMin(t) < 24 * 60;

/** Days (D) on which each habit happened; also reads what the sleep log and the food log already know, so nothing is logged twice. */
export function habitDays(i: PatternInput): Record<Exclude<PatternHabit, FocusFactor>, Set<DateKey>> {
  const out: Record<Exclude<PatternHabit, FocusFactor>, Set<DateKey>> = { cannabis: new Set(), alcohol: new Set(), caffeineLate: new Set(), screens: new Set(), cold: new Set(), meditation: new Set() };
  for (const s of alive(i.practice ?? [])) (s.kind === 'cold' ? out.cold : out.meditation).add(s.date);
  for (const h of alive(i.habits)) {
    if (h.kind === 'cannabis') out.cannabis.add(h.date);
    else if (h.kind === 'alcohol') out.alcohol.add(h.date);
    else if (h.kind === 'caffeine' && lateTime(h.time)) out.caffeineLate.add(h.date);
    else if (h.kind === 'screens') out.screens.add(h.date);
  }
  // the sleep entry of the morning after remembers the evening before
  for (const s of alive(i.sleep)) {
    if (s.kind === 'nap') continue;
    const d = addDays(s.date, -1);
    if ((s.alcoholDrinks ?? 0) > 0) out.alcohol.add(d);
    if (lateTime(s.caffeineLastTime)) out.caffeineLate.add(d);
    if (s.disturbances?.includes('screens')) out.screens.add(d);
  }
  for (const f of alive(i.food)) if (f.time && lateTime(f.time) && isCaffeinated(f)) out.caffeineLate.add(f.date);
  return out;
}

/** The outcome of one day (the day after the habit): a number, or undefined when nothing was logged for it. */
function outcomeOn(o: PatternOutcome, day: DateKey, i: PatternInput, idx: Index): number | undefined {
  switch (o) {
    case 'sleep': { const m = idx.nights.get(day); return m && m.length ? mean(m) : undefined; }
    case 'dreams': return idx.nights.has(day) ? (idx.dreamDays.has(day) ? 1 : 0) : undefined;
    case 'lowMood': { const m = idx.mood.get(day); if (!m) return undefined; return ['low', 'rough'].includes(m[m.length - 1].mood) ? 1 : 0; }
    case 'stressed': { const l = (idx.mood.get(day) ?? []).map((m) => stressOf(m)).filter((x): x is NonNullable<typeof x> => x != null); return l.length ? (l[l.length - 1] >= STRESS_HIGH_FROM ? 1 : 0) : undefined; }
    case 'pulse': { const p = idx.pulse.get(day); return p && p.length ? mean(p) : undefined; }
    case 'symptoms': { const c = idx.cycle.get(day); return c ? c.symptoms.length : undefined; }
    case 'lowFocus': { const f = idx.focus.get(day); return f === undefined ? undefined : f <= 2 ? 1 : 0; }
  }
}
interface Index { /** the last focus tap of each day */ focus: Map<DateKey, number>; nights: Map<DateKey, number[]>; dreamDays: Set<DateKey>; mood: Map<DateKey, MoodEntry[]>; pulse: Map<DateKey, number[]>; cycle: Map<DateKey, CycleDay>; odd: Set<DateKey> }
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => m.set(k, [...(m.get(k) ?? []), v]);

function indexOf(i: PatternInput): Index {
  const nights = new Map<DateKey, number[]>(), pulse = new Map<DateKey, number[]>(), mood = new Map<DateKey, MoodEntry[]>(), cycle = new Map<DateKey, CycleDay>();
  for (const s of alive(i.sleep)) { if (s.kind === 'nap') continue; const m = entryMinutes(s); if (m && m > 0) push(nights, s.date, m); }
  for (const m of [...alive(i.mood)].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))) push(mood, m.date, m);
  for (const r of alive(i.readings)) { const v = r.kind === 'pulse' ? r.value : r.kind === 'bp' ? r.pulse : undefined; if (v) push(pulse, r.date, v); }
  for (const c of alive(i.cycleDays)) cycle.set(c.date, c);
  const odd = new Set<DateKey>();
  for (const h of alive(i.habits)) if (h.kind === 'tag' && h.sub && ODD_DAY_TAGS.includes(h.sub)) odd.add(h.date);
  const focus = new Map<DateKey, number>();
  for (const f of [...alive(i.focus ?? [])].filter((x) => x.kind === 'focus' && x.level).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt))) focus.set(f.date, f.level!);
  return { focus, nights, dreamDays: new Set(alive(i.dreams).map((d) => d.date)), mood, pulse, cycle, odd };
}

const isRate = (o: PatternOutcome) => o === 'dreams' || o === 'lowMood' || o === 'stressed' || o === 'lowFocus';
const threshold = (o: PatternOutcome): number => (isRate(o) ? MIN_DIFF.rate : o === 'sleep' ? MIN_DIFF.sleepMin : o === 'pulse' ? MIN_DIFF.pulse : MIN_DIFF.symptoms);

function group(values: number[], o: PatternOutcome): Group {
  return isRate(o) ? { n: values.length, hits: values.filter((v) => v === 1).length } : { n: values.length, value: values.length ? round1(mean(values)) : undefined };
}
const level = (g: Group): number => (g.hits != null ? g.hits / g.n : g.value ?? 0);

/** The patterns worth showing for the last LOOKBACK_DAYS days, strongest first. Empty when no habit and outcome pair has enough days on both sides. */
export function buildPatterns(i: PatternInput): Pattern[] {
  const days = habitDays(i), idx = indexOf(i), found: Pattern[] = [];
  const first = addDays(i.today, -LOOKBACK_DAYS);
  for (const habit of PATTERN_HABITS) {
    let best: Pattern | undefined;
    for (const o of PATTERN_OUTCOMES) {
      const w: number[] = [], wo: number[] = [];
      for (let d = first; d < i.today; d = addDays(d, 1)) {
        const next = addDays(d, 1);
        if (idx.odd.has(d) || idx.odd.has(next)) continue;
        const v = outcomeOn(o, next, i, idx);
        if (v === undefined) continue;
        (days[habit].has(d) ? w : wo).push(v);
      }
      if (w.length < MIN_N || wo.length < MIN_N) continue;
      const a = group(w, o), b = group(wo, o);
      const diff = Math.abs(level(a) - level(b));
      if (diff < threshold(o)) continue;
      const score = diff / threshold(o);
      if (!best || score > best.score) best = { habit, outcome: o, withHabit: a, without: b, score };
    }
    if (best) found.push(best);
  }
  found.push(...focusFactorPatterns(i, idx, days, first));
  return found.sort((a, b) => b.score - a.score).slice(0, MAX_PATTERNS);
}

/** Focus on a day against the same day's factors. At least MIN_N days with and without, a rate difference of MIN_DIFF.rate, odd days (travel, sick ...) left out. */
function focusFactorPatterns(i: PatternInput, idx: Index, days: ReturnType<typeof habitDays>, first: DateKey): Pattern[] {
  const workouts = new Set(alive(i.workouts ?? []).map((w) => w.date));
  const caffeineDays = new Set<DateKey>([...alive(i.habits).filter((h) => h.kind === 'caffeine').map((h) => h.date), ...days.caffeineLate]);
  const has: Record<FocusFactor, (d: DateKey) => boolean | undefined> = {
    shortSleep: (d) => { const m = idx.nights.get(d); return m && m.length ? mean(m) < SHORT_NIGHT_MIN : undefined; },
    caffeine: (d) => caffeineDays.has(d),
    workout: (d) => workouts.has(d),
    luteal: (d) => { const p = i.phaseOf?.(d); return p ? p === 'luteal' : undefined; },
  };
  const out: Pattern[] = [];
  for (const factor of FOCUS_FACTORS) {
    const w: number[] = [], wo: number[] = [];
    for (let d = first; d <= i.today; d = addDays(d, 1)) {
      if (idx.odd.has(d)) continue;
      const f = idx.focus.get(d), h = has[factor](d);
      if (f === undefined || h === undefined) continue;
      (h ? w : wo).push(f <= 2 ? 1 : 0);
    }
    if (w.length < MIN_N || wo.length < MIN_N) continue;
    const a = group(w, 'lowFocus'), b = group(wo, 'lowFocus'), diff = Math.abs(level(a) - level(b));
    if (diff >= MIN_DIFF.rate) out.push({ habit: factor, outcome: 'lowFocus', withHabit: a, without: b, score: diff / MIN_DIFF.rate });
  }
  return out;
}
