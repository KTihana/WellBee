import { describe, expect, it } from 'vitest';
import { adjustedGoal, weightRate } from './weightRate.ts';
import { macroTargets, proteinGoalApplies } from './targets.ts';
import { addDays } from '../../lib/recurrence.ts';

const TODAY = '2026-11-13';
/** Daily weigh-ins for `days` days ending today, moving linearly by `perWeek` kg/week from `start`. */
const series = (start: number, perWeek: number, days: number) => Array.from({ length: days }, (_, i) => ({ date: addDays(TODAY, -(days - 1 - i)), kg: start + (perWeek / 7) * i }));

describe('weightRate', () => {
  it('needs at least 3 weigh-ins', () => { expect(weightRate(series(70, -0.4, 2), TODAY)).toBeNull(); });
  it('reads a steady loss as a negative rate, unflagged', () => {
    const r = weightRate(series(70, -0.4, 28), TODAY)!;
    expect(r.kgPerWeek).toBeLessThan(0);
    expect(r.kgPerWeek).toBeGreaterThan(-0.6);
    expect(r.flag).toBeNull();
  });
  it('flags a loss above 1 %/week as fast', () => { expect(weightRate(series(80, -1.2, 28), TODAY)!.flag).toBe('fast'); });
  it('flags 3+ flat weeks as stalled', () => { expect(weightRate(series(70, 0, 28), TODAY)!.flag).toBe('stalled'); });
  it('does not flag stalled with under 3 weeks of history', () => { expect(weightRate(series(70, 0, 14), TODAY)!.flag).toBeNull(); });
  it('ignores a trend with no recent weigh-in', () => { expect(weightRate(series(70, -0.4, 28).slice(0, 10), TODAY)).toBeNull(); });
});

describe('adjustedGoal', () => {
  it('adds 100 kcal when losing fast, takes 100 when stalled', () => { expect(adjustedGoal(1800, 'fast')).toBe(1900); expect(adjustedGoal(1800, 'stalled')).toBe(1700); });
  it('never goes under the floor', () => { expect(adjustedGoal(1250, 'stalled')).toBeNull(); });
  it('no flag, no change', () => { expect(adjustedGoal(1800, null)).toBeNull(); });
});

describe('protein for fat loss / strength', () => {
  const base = { weightKg: 70, kcal: 1800 };
  it('stays EFSA 0.83 g/kg without those goals', () => { const m = macroTargets({ ...base, goals: ['sleep'] }); expect(m.protein.min).toBe(58); expect(m.protein.target).toBeUndefined(); expect(m.proteinG).toBe(58); });
  it('fat loss: 1.2-1.6 g/kg, aimed at the middle', () => { const m = macroTargets({ ...base, goals: ['fatLoss'] }); expect(m.protein).toMatchObject({ min: 84, max: 112, target: 98 }); expect(m.proteinG).toBe(98); });
  it('strength too', () => { expect(macroTargets({ ...base, goals: ['strength'] }).proteinG).toBe(98); });
  it('not in pregnancy', () => { expect(macroTargets({ ...base, goals: ['fatLoss'], pregnant: true }).proteinG).toBe(58); expect(proteinGoalApplies(['fatLoss'], true)).toBe(false); });
  it('no weight, no weight-based target', () => { expect(macroTargets({ kcal: 1800, goals: ['fatLoss'] }).proteinG).toBeNull(); });
});
