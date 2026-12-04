import { NUTRIENT_KEYS, type Food, type FoodAmount, type NutrientKey, type NutrientTotals, type Nutrients } from './types.ts';

const empty = <T,>(v: T) => Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, v])) as Record<NutrientKey, T>;

/**
 * Sum nutrients for (foodId, grams) pairs. Unknown values are never treated as 0: a nutrient is `null` in `totals` only when
 * NO food had a value; `unknownCount` says how many foods lacked it, so the UI can show "at least X" / "incomplete".
 */
export function nutrientTotals(items: FoodAmount[], byId: ReadonlyMap<string, Food>): NutrientTotals {
  const totals = empty<number | null>(null) as Nutrients;
  const unknownCount = empty(0);
  const missing: string[] = [];
  let grams = 0;
  for (const { foodId, grams: g } of items) {
    const food = byId.get(foodId);
    if (!food) { missing.push(foodId); continue; }
    if (!(g > 0)) continue;
    grams += g;
    for (const k of NUTRIENT_KEYS) {
      const per100 = food.nutrients[k];
      if (per100 == null) { unknownCount[k]++; continue; }
      totals[k] = (totals[k] ?? 0) + (per100 * g) / 100;
    }
  }
  for (const k of NUTRIENT_KEYS) if (totals[k] != null) totals[k] = Math.round((totals[k] as number) * 1000) / 1000;
  return { totals, unknownCount, grams, missing };
}

/** Nutrients for one amount of one food (null stays null). */
export function nutrientsFor(food: Food, grams: number): Nutrients {
  return nutrientTotals([{ foodId: food.id, grams }], new Map([[food.id, food]])).totals;
}

/** Glycemic load for a portion; null unless a published GI exists for the food. */
export const glycemicLoad = (food: Food, grams: number): number | null => (food.glPer100g == null ? null : Math.round(food.glPer100g * grams) / 100);
