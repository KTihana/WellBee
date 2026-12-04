import { describe, expect, it } from 'vitest';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { niceTicks, averageTotals, averages, dayBudget, historyDays, macroShares, perDayTotals, splitKcal, splitOf, sumMacros, knownMacroCount } from './macroSplit.ts';

const e = (date: string, kcal: number, p = 0, c = 0, f = 0, extra: Partial<FoodLogEntry> = {}): FoodLogEntry => ({
  id: `${date}-${kcal}-${p}`, createdAt: '', updatedAt: '', date, meal: 'lunch', name: 'x', grams: 100, kcal, source: 'search',
  nutrients: { kcal, protein: p, carbs: c, fat: f }, ...extra,
} as FoodLogEntry);

describe('splitKcal', () => {
  it('uses 4/4/9 kcal per gram and splits the energy', () => {
    const s = splitKcal(500, 30, 50, 20); // 120 + 200 + 180 = 500
    expect(s.p).toBeCloseTo(120); expect(s.c).toBeCloseTo(200); expect(s.f).toBeCloseTo(180);
    expect(s.rest).toBe(0); expect(s.total).toBe(500);
  });
  it('scales macros that are a little off the energy (fibre, rounding) and keeps the total', () => {
    const s = splitKcal(1000, 50, 100, 40); // macros = 960 kcal, 96% of the energy
    expect(s.p + s.c + s.f).toBeCloseTo(1000); expect(s.rest).toBe(0);
    const over = splitKcal(400, 50, 50, 20); // macros = 580 > energy: scaled down
    expect(over.p + over.c + over.f).toBeCloseTo(400); expect(over.total).toBe(400);
  });
  it('shows the unexplained energy as "rest" (unknown macros, alcohol)', () => {
    const s = splitKcal(600, 20, 20, 5); // 205 kcal known
    expect(s.p + s.c + s.f).toBeCloseTo(205); expect(s.rest).toBeCloseTo(395); expect(s.total).toBe(600);
    expect(splitKcal(300, null, null, null)).toEqual({ p: 0, c: 0, f: 0, rest: 300, total: 300 });
  });
  it('an empty day is all zeros', () => {
    expect(splitKcal(0, 0, 0, 0)).toEqual({ p: 0, c: 0, f: 0, rest: 0, total: 0 });
    expect(splitKcal(null)).toEqual({ p: 0, c: 0, f: 0, rest: 0, total: 0 });
  });
  it('shares add up to 100', () => {
    const sh = macroShares(splitKcal(500, 30, 50, 20));
    expect(sh).toEqual({ p: 24, c: 40, f: 36 });
    expect(macroShares(splitKcal(0))).toEqual({ p: 0, c: 0, f: 0 });
  });
});

describe('per-day totals', () => {
  const log = [e('2026-11-10', 400, 20, 40, 10), e('2026-11-10', 100, 5, 10, 2), e('2026-11-11', 700, 30, 80, 20), e('2026-11-01', 999), e('2026-11-11', 50, 1, 1, 1, { deletedAt: '2026-11-11' })];
  it('sums a range in one pass, skipping deleted and out-of-range entries', () => {
    const m = perDayTotals(log, '2026-11-05', '2026-11-12');
    expect([...m.keys()].sort()).toEqual(['2026-11-10', '2026-11-11']);
    expect(m.get('2026-11-10')).toMatchObject({ kcal: 500, protein: 25, carbs: 50, fat: 12, entries: 2 });
    expect(m.get('2026-11-11')?.entries).toBe(1);
  });
  it('sumMacros uses the entry kcal when the snapshot has none', () => {
    expect(sumMacros([e('2026-11-10', 0, 0, 0, 0, { nutrients: {}, kcal: 250 })]).kcal).toBe(250);
  });
  it('is fast for a long log', () => {
    const big = Array.from({ length: 50000 }, (_, i) => e(`2026-${String(1 + (i % 11)).padStart(2, '0')}-10`, 100, 5, 10, 2));
    const t = performance.now(); perDayTotals(big, '2026-10-01', '2026-11-30'); expect(performance.now() - t).toBeLessThan(200);
  });
});

describe('history days', () => {
  const workouts = [{ date: '2026-11-11', kind: 'strength' as const, durationMin: 60, kcalBurned: 300 }];
  const entries = [e('2026-11-10', 2000, 100, 250, 55), e('2026-11-11', 2100, 100, 250, 60), e('2026-11-12', 2600, 100, 300, 90)];
  const days = historyDays({ entries, workouts, base: 2000, to: '2026-11-13', days: 5 });
  it('returns only logged days oldest first, skipping unlogged days', () => {
    expect(days.map((d) => d.date)).toEqual(['2026-11-10', '2026-11-11', '2026-11-12']);
    expect(days.map((d) => d.logged)).toEqual([true, true, true]);
    const empty = historyDays({ entries: [], workouts: [], base: 2000, to: '2026-11-13', days: 5 });
    expect(empty.map((d) => d.logged)).toEqual([false, false, false, false, false]);
  });
  it('gives each day its own budget including that day\'s workout allowance', () => {
    expect(days.map((d) => d.budget)).toEqual([2000, 2150, 2000]);
    expect(dayBudget(2000, workouts, '2026-11-11')).toBe(2150);
  });
  it('flags over and near (within 10%, either way)', () => {
    expect(days[0].near).toBe(true); expect(days[0].over).toBe(false);
    expect(days[1].near).toBe(true); // 2100 vs 2150 budget
    expect(days[2].over).toBe(true); expect(days[2].near).toBe(false); // 2600 vs 2000
  });
  it('averages only the days with entries', () => {
    expect(averages(days)).toEqual({ logged: 3, near: 2, kcal: 2233, protein: 100, carbs: 267, fat: 68 });
    expect(averages(days.filter((d) => !d.logged))).toBeNull();
  });
  it('exactly 10% off is still near', () => {
    const d = historyDays({ entries: [e('2026-11-13', 2200, 0, 0, 0)], workouts: [], base: 2000, to: '2026-11-13', days: 1 });
    expect(d[0].near).toBe(true);
  });
});

describe('nutrient averages', () => {
  it('means over the days that have entries and knew the nutrient', () => {
    const a = e('2026-11-10', 100, 0, 0, 0, { nutrients: { kcal: 100, fibre: 10 } });
    const b = e('2026-11-11', 100, 0, 0, 0, { nutrients: { kcal: 300, fibre: 20 } });
    const c = e('2026-11-11', 100, 0, 0, 0, { nutrients: { kcal: 100 } });
    const t = averageTotals([a, b, c], '2026-11-01', '2026-11-13');
    expect(t.entries).toBe(2); expect(t.totals.kcal).toBe(250); expect(t.totals.fibre).toBe(15); expect(t.totals.vitC).toBeNull();
  });
});

describe('niceTicks', () => {
  it('rounds the axis up to a round number with at most 5 steps', () => {
    expect(niceTicks(1620)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(niceTicks(2000)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(niceTicks(2600)).toEqual([0, 1000, 2000, 3000]);
    expect(niceTicks(380)).toEqual([0, 100, 200, 300, 400]);
    expect(niceTicks(0)).toEqual([0, 100]);
  });
});

describe('unknown macros are not 0 g', () => {
  const unk = (kcal: number, nutrients: Partial<FoodLogEntry['nutrients']>) => ({ ...e('2026-11-10', kcal), nutrients: { kcal, ...nutrients } } as FoodLogEntry);
  it('remembers which macros any entry knew', () => {
    const m = sumMacros([unk(200, { protein: 10 }), unk(300, { protein: 5, fat: 2 })]);
    expect(m.known).toEqual({ protein: true, carbs: false, fat: true });
    expect(m.protein).toBe(15);
    expect(knownMacroCount(m)).toBe(2);
  });
  it('draws no split when only one macro is known', () => {
    expect(splitOf(sumMacros([unk(400, { protein: 30 })]))).toEqual({ p: 0, c: 0, f: 0, rest: 400, total: 400 });
  });
  it('draws a split from two known macros', () => {
    const s = splitOf(sumMacros([unk(400, { protein: 30, carbs: 50 })]));
    expect(s.p).toBeGreaterThan(0); expect(s.c).toBeGreaterThan(0); expect(s.f).toBe(0);
  });
  it('averages leave out a macro no day knew', () => {
    const days = historyDays({ entries: [unk(400, { protein: 30 })], workouts: [], base: 2000, to: '2026-11-10', days: 1 });
    const a = averages(days)!;
    expect(a.protein).toBe(30); expect(a.carbs).toBeNull(); expect(a.fat).toBeNull();
  });
});
