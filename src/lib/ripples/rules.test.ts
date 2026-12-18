import { describe, expect, it } from 'vitest';
import { computeActiveRipples, hasFattyMeal, nudgeForFood, nudgeForSupplement, nudgeForTea, upperLimitRipples } from './rules.ts';
import type { FoodLogEntry, SupplementStackItem } from '../db/entities.ts';

const food = (name: string, fat: number): FoodLogEntry => ({
  id: name, date: '2026-12-16', time: '12:00', meal: 'lunch', name, grams: 100,
  kcal: 200, nutrients: { fat, fibre: 4 }, source: 'manual', createdAt: '', updatedAt: '',
} as unknown as FoodLogEntry);

const supp = (name: string): SupplementStackItem => ({
  id: name, name, dose: 1, doseUnit: 'caps', timesOfDay: ['morning'],
  schedule: { kind: 'everyNDays', startDate: '2026-12-16', interval: 1 }, createdAt: '', updatedAt: '',
} as SupplementStackItem);

describe('Signal -> Ripple -> Nudge rules', () => {
  it('detects fatty meals (>=8 g fat in one entry or >=15 g total)', () => {
    expect(hasFattyMeal([food('Apple', 0.2)])).toBe(false);
    expect(hasFattyMeal([food('Avocado toast', 12)])).toBe(true);
    expect(hasFattyMeal([food('A', 7), food('B', 8)])).toBe(true);
  });

  it('nudges Iron -> wait 1 h for tea/coffee and starts 60 min timer', () => {
    const n = nudgeForSupplement('Iron Bisglycinate', []);
    expect(n?.key).toBe('ripples.nudgeIron');
    expect(n?.timerMinutes).toBe(60);
    expect(n?.timerKind).toBe('iron-tea');
  });

  it('nudges fat-soluble vitamins based on whether a fatty meal is logged', () => {
    expect(nudgeForSupplement('Vitamin D3 + K2', [])?.key).toBe('ripples.nudgeFatNeed');
    expect(nudgeForSupplement('Vitamin D3 + K2', [food('Eggs & olive oil', 14)])?.key).toBe('ripples.nudgeFatBoosted');
  });

  it('nudges acidic drinks for enamel 30 min brushing wait and fatty meal boosting vitamins', () => {
    const acid = nudgeForFood(food('Lemon water', 0), [], false);
    expect(acid?.key).toBe('ripples.nudgeAcidBrush');
    expect(acid?.timerMinutes).toBe(30);

    const fattyBoost = nudgeForFood(food('Salmon bowl', 18), [supp('Omega-3')], false);
    expect(fattyBoost?.key).toBe('ripples.nudgeMealBoostsVits');
  });

  it('nudges Rosehip tea as an iron booster and Black tea as an iron blocker', () => {
    expect(nudgeForTea('Rosehip tea', 'herbal', [supp('Iron')])?.key).toBe('ripples.nudgeTeaIronBoost');
    expect(nudgeForTea('Earl Grey', 'black', [supp('Iron')])?.key).toBe('ripples.nudgeTeaIron');
    expect(nudgeForTea('Green tea', 'green', [])).toMatchObject({
      key: 'ripples.nudgeTeaIron',
      timerKind: 'tea-iron',
      timerMinutes: 60,
    });
    expect(nudgeForTea('Hibiscus', 'hibiscus', [])?.key).toBe('ripples.nudgeAcidBrush');
  });

  it('starts 2-hour timers for Zinc and Calcium and surfaces them in active ripples', () => {
    expect(nudgeForSupplement('Zinc', [])).toMatchObject({
      key: 'ripples.nudgeZinc',
      timerKind: 'zinc-space',
      timerMinutes: 120,
    });
    expect(nudgeForSupplement('Calcium', [])).toMatchObject({
      key: 'ripples.nudgeCalcium',
      timerKind: 'calcium-space',
      timerMinutes: 120,
    });
    const active = computeActiveRipples({
      todayFoods: [],
      takenSuppsToday: [],
      combinedTotals: {},
      waterMl: 0,
      activeTimerKinds: ['tea-iron', 'zinc-space', 'calcium-space'],
    });
    expect(active.map((r) => r.id)).toEqual(['active-tea-iron', 'active-zinc-space', 'active-calcium-space']);
  });

  it('flags upper limits and caps active ripples to 4 calm items', () => {
    expect(upperLimitRipples({ zn: 45, se: 300 }).map((r) => r.id)).toEqual(['ul-zn', 'ul-se']);
    const active = computeActiveRipples({
      todayFoods: [food('Oats', 3)],
      takenSuppsToday: [supp('Vitamin D3'), supp('Iron')],
      combinedTotals: { zn: 50, fibre: 30 },
      waterMl: 500,
      sleepMinutes: 300,
      cyclePhase: 'menstrual',
      microneedlingRecovery: true,
      activeTimerKinds: ['iron-tea', 'enamel-brush'],
    });
    expect(active.length).toBe(4);
  });
});
