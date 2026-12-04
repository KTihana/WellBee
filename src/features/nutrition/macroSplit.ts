import type { DateKey, FoodLogEntry, Workout } from '../../lib/db/entities.ts';
import { NUTRIENT_KEYS, type NutrientKey } from '../../lib/foods/types.ts';
import { workoutBonus } from './calorieGoal.ts';
import { dayTotals, shiftDay, type DayTotals } from './diary.ts';

/** Atwater factors: kcal per gram. */
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;
/** "Near goal" = within this share of the day's budget, either way. */
export const NEAR = 0.1;
/** When the three macros explain at least this share of the energy, they are scaled to fill it (fibre, rounding); below it the gap is shown as "other". */
const FILL = 0.9;

/** Energy of one bar split by where it came from. `rest` = energy the macros do not explain (unknown macros, alcohol); `total` = p + c + f + rest. */
export interface Split { p: number; c: number; f: number; rest: number; total: number }

/** Protein / carbs / fat in grams (null = unknown) and the day's energy -> kcal per macro. Macros that over- or under-shoot the energy slightly are scaled to it. */
export function splitKcal(kcal: number | null | undefined, protein?: number | null, carbs?: number | null, fat?: number | null): Split {
  const mp = Math.max(0, protein ?? 0) * KCAL_PER_G.protein, mc = Math.max(0, carbs ?? 0) * KCAL_PER_G.carbs, mf = Math.max(0, fat ?? 0) * KCAL_PER_G.fat;
  const m = mp + mc + mf;
  const k = kcal != null && kcal > 0 ? kcal : m;
  if (m <= 0) return { p: 0, c: 0, f: 0, rest: Math.max(0, k), total: Math.max(0, k) };
  if (m >= k * FILL) { const s = k / m; return { p: mp * s, c: mc * s, f: mf * s, rest: 0, total: k }; }
  return { p: mp, c: mc, f: mf, rest: k - m, total: k };
}

/** Share of the macro energy per macro (0-100, rounded so the three add to 100); zeros when nothing is known. */
export function macroShares(s: Split): { p: number; c: number; f: number } {
  const m = s.p + s.c + s.f;
  if (m <= 0) return { p: 0, c: 0, f: 0 };
  const p = Math.round((s.p / m) * 100), c = Math.round((s.c / m) * 100);
  return { p, c, f: 100 - p - c };
}

/** `known`: at least one entry had a value for that macro. A macro nobody knew is "unknown" (shown as "–"), never 0 g. */
export interface DayMacros { kcal: number; protein: number; carbs: number; fat: number; entries: number; known: { protein: boolean; carbs: boolean; fat: boolean } }
const EMPTY = (): DayMacros => ({ kcal: 0, protein: 0, carbs: 0, fat: 0, entries: 0, known: { protein: false, carbs: false, fat: false } });

function add(d: DayMacros, e: Pick<FoodLogEntry, 'nutrients' | 'kcal'>) {
  d.entries++;
  d.kcal += e.nutrients?.kcal ?? e.kcal ?? 0;
  for (const k of ['protein', 'carbs', 'fat'] as const) {
    const v = e.nutrients?.[k];
    if (v != null) { d[k] += v; d.known[k] = true; }
  }
}

/** Number of macros (of protein, carbs, fat) that at least one entry knew. */
export const knownMacroCount = (m: Pick<DayMacros, 'known'>): number => Number(m.known.protein) + Number(m.known.carbs) + Number(m.known.fat);

/**
 * The energy split of a day or meal. With fewer than two known macros the split would be a guess (one macro alone says nothing about the other two),
 * so everything stays in `rest`: the bar draws one neutral segment and the legend is hidden.
 */
export function splitOf(m: DayMacros): Split {
  if (knownMacroCount(m) < 2) return splitKcal(m.kcal);
  return splitKcal(m.kcal, m.known.protein ? m.protein : null, m.known.carbs ? m.carbs : null, m.known.fat ? m.fat : null);
}

/** Sum of the entries' snapshots (deleted ones skipped; unknown values count as nothing). One pass. */
export function sumMacros(entries: Pick<FoodLogEntry, 'nutrients' | 'kcal' | 'deletedAt'>[]): DayMacros {
  const out = EMPTY();
  for (const e of entries) if (!e.deletedAt) add(out, e);
  return out;
}

/** Per-day totals of a date range in ONE pass over the food log (days without entries are not in the map). */
export function perDayTotals(entries: readonly FoodLogEntry[], from: DateKey, to: DateKey): Map<DateKey, DayMacros> {
  const out = new Map<DateKey, DayMacros>();
  for (const e of entries) {
    if (e.deletedAt || e.date < from || e.date > to) continue;
    let d = out.get(e.date);
    if (!d) { d = EMPTY(); out.set(e.date, d); }
    add(d, e);
  }
  return out;
}

/** One day's budget: the daily goal plus about half of that day's logged workout burn. */
export function dayBudget(base: number, workouts: Pick<Workout, 'date' | 'kind' | 'durationMin' | 'kcalBurned'>[], date: DateKey, weightKg?: number): number {
  return base + workoutBonus(workouts, date, weightKg);
}

export interface HistoryDay { date: DateKey; logged: boolean; budget: number; macros: DayMacros; split: Split; over: boolean; near: boolean }

/** Up to the last `days` logged days on or before `to` (oldest first), skipping days with nothing logged. Falls back to `days` empty slots when nothing is logged yet. */
export function historyDays(a: { entries: readonly FoodLogEntry[]; workouts: Pick<Workout, 'date' | 'kind' | 'durationMin' | 'kcalBurned'>[]; base: number; weightKg?: number; to: DateKey; days: number }): HistoryDay[] {
  const per = perDayTotals(a.entries, '0000-01-01', a.to);
  const loggedDates = [...per.keys()].filter((d) => per.get(d)!.entries > 0).sort();
  const dates = loggedDates.length
    ? loggedDates.slice(-a.days)
    : Array.from({ length: a.days }, (_, i) => shiftDay(a.to, -(a.days - 1) + i));
  return dates.map((date) => {
    const m = per.get(date);
    const logged = !!m && m.entries > 0;
    const macros = m ?? EMPTY();
    const budget = dayBudget(a.base, a.workouts, date, a.weightKg);
    return { date, logged, budget, macros, split: splitOf(macros), over: logged && macros.kcal > budget, near: logged && Math.abs(macros.kcal - budget) <= NEAR * budget };
  });
}

/** protein / carbs / fat are null when no logged day knew them */
export interface Averages { logged: number; near: number; kcal: number; protein: number | null; carbs: number | null; fat: number | null }
/** Averages over the days that have entries only (a day with nothing logged is not a zero). */
export function averages(days: readonly HistoryDay[]): Averages | null {
  const l = days.filter((d) => d.logged);
  if (!l.length) return null;
  const mean = (f: (d: HistoryDay) => number, k?: 'protein' | 'carbs' | 'fat') => {
    const use = k ? l.filter((d) => d.macros.known[k]) : l;
    return use.length ? Math.round(use.reduce((s, d) => s + f(d), 0) / use.length) : null;
  };
  return { logged: l.length, near: l.filter((d) => d.near).length, kcal: mean((d) => d.macros.kcal) ?? 0, protein: mean((d) => d.macros.protein, 'protein'), carbs: mean((d) => d.macros.carbs, 'carbs'), fat: mean((d) => d.macros.fat, 'fat') };
}

/** Nutrient averages over the days that have entries, shaped like one day's totals so the nutrient list can show them. A nutrient is the mean of the days that knew it. */
export function averageTotals(entries: readonly FoodLogEntry[], from: DateKey, to: DateKey): DayTotals {
  const byDay = new Map<DateKey, FoodLogEntry[]>();
  for (const e of entries) if (!e.deletedAt && e.date >= from && e.date <= to) { const l = byDay.get(e.date); if (l) l.push(e); else byDay.set(e.date, [e]); }
  const days = [...byDay.values()].map((l) => dayTotals(l)).filter((d) => d.entries > 0);
  const totals = {} as Record<NutrientKey, number | null>;
  const unknownCount = {} as Record<NutrientKey, number>;
  for (const k of NUTRIENT_KEYS) {
    const known = days.map((d) => d.totals[k]).filter((v): v is number => v != null);
    totals[k] = known.length ? Math.round((known.reduce((s, v) => s + v, 0) / known.length) * 100) / 100 : null;
    unknownCount[k] = days.reduce((s, d) => s + d.unknownCount[k], 0);
  }
  return { totals, unknownCount, entries: days.length, estimated: days.reduce((s, d) => s + d.estimated, 0) };
}

/** Round y-axis ticks for a chart whose tallest value is `max`: 0 up to the first multiple of 100 / 250 / 500 / 1000 that gives at most 5 steps. */
export function niceTicks(max: number): number[] {
  const m = Math.max(max, 1);
  const step = [100, 250, 500, 1000, 2000].find((s) => Math.ceil(m / s) <= 5) ?? 2000;
  const top = Math.ceil(m / step) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}
