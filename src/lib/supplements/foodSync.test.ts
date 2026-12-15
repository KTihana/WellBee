import { describe, expect, it } from 'vitest';
import type { FoodLogEntry, SupplementStackItem } from '../db/entities.ts';
import { fallbackProteinEntry, isFoodLikeSupplement, latestMatchingFood, matchingFoodEntries, supplementMatchesFoodName, supplementNutritionEntry } from './foodSync.ts';

const baseFood = (o: Partial<FoodLogEntry>): FoodLogEntry => ({
  id: 'f1',
  createdAt: '2026-12-06T08:00:00Z',
  updatedAt: '2026-12-06T08:00:00Z',
  date: '2026-12-06',
  time: '08:00',
  meal: 'breakfast',
  name: 'Iced coffee protein',
  grams: 30,
  kcal: 112,
  nutrients: { kcal: 112, protein: 22, carbs: 3, fat: 1 },
  source: 'manual',
  ...o,
});

const baseSupp = (o: Partial<SupplementStackItem>): SupplementStackItem => ({
  id: 's1',
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z',
  name: 'Iced coffee protein',
  dose: 30,
  doseUnit: 'g',
  schedule: { kind: 'everyNDays', startDate: '2026-12-01', interval: 1 },
  timesOfDay: ['morning'],
  ownedOn: '2026-12-01',
  ...o,
});

describe('supplement <-> food two-way matching', () => {
  it('matches exact and expanded names while ignoring accents/case', () => {
    expect(supplementMatchesFoodName('Iced coffee protein', 'iced coffee protein')).toBe(true);
    expect(supplementMatchesFoodName('Iced coffee protein', 'MyProtein Iced Coffee Protein (30g)')).toBe(true);
    expect(supplementMatchesFoodName('Vitamin D3', 'Oatmeal')).toBe(false);
    expect(supplementMatchesFoodName('D3', 'Vitamin D3 milk')).toBe(false); // short single token never false-matches
  });

  it('finds matching entries on a day and ignores deleted ones', () => {
    const entries = [
      baseFood({ id: 'a', name: 'Iced coffee protein' }),
      baseFood({ id: 'b', name: 'Iced coffee protein', deletedAt: '2026-12-06T09:00:00Z' }),
      baseFood({ id: 'c', name: 'Greek yoghurt' }),
    ];
    expect(matchingFoodEntries(baseSupp({}), entries).map((e) => e.id)).toEqual(['a']);
  });

  it('picks the most recent matching food entry to reuse meal and macros', () => {
    const older = baseFood({ id: 'old', date: '2026-12-01', meal: 'snack', kcal: 100 });
    const newer = baseFood({ id: 'new', date: '2026-12-05', meal: 'breakfast', kcal: 120 });
    expect(latestMatchingFood(baseSupp({}), [older, newer])?.id).toBe('new');
  });

  it('identifies food-like protein/shake supplements and builds sensible fallback entry', () => {
    expect(isFoodLikeSupplement('Iced coffee protein')).toBe(true);
    expect(isFoodLikeSupplement('Whey isolate')).toBe(true);
    expect(isFoodLikeSupplement('Magnesium bisglycinate')).toBe(false);
    const e = fallbackProteinEntry(baseSupp({ name: 'Iced coffee protein', dose: 30, doseUnit: 'g' }), '2026-12-06', '08:30');
    expect(e).toMatchObject({ meal: 'breakfast', grams: 30, kcal: 115, name: 'Iced coffee protein' });
    expect(e.nutrients.protein).toBe(23);
  });

  it('builds a calorie-scaled Nutrition Diary entry from supplement kcalPer100', () => {
    const weizenkeime = baseSupp({
      name: 'Bio Weizenkeime',
      dose: 10,
      doseUnit: 'g',
      kcalPer100: 367,
      proteinPer100: 28,
    });
    const e = supplementNutritionEntry(weizenkeime, '2026-12-15', '09:00');
    expect(e).toMatchObject({
      meal: 'breakfast',
      grams: 10,
      kcal: 37,
      name: 'Bio Weizenkeime',
    });
    expect(e?.nutrients.protein).toBe(2.8);
    expect(supplementNutritionEntry(baseSupp({ name: 'D3', dose: 2000, doseUnit: 'IU' }), '2026-12-15', '09:00')).toBeNull();
  });
});
