import type { DateKey, FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import { nutrientsFor } from '../../lib/foods/totals.ts';
import type { Food, Portion } from '../../lib/foods/types.ts';
import { displayName, type NewFoodEntry } from './diary.ts';

export type Lang = 'en' | 'hr';
/** Full database name in the app language (stored on the log entry; shown in the edit sheet). */
export const foodName = (f: Food, lang: Lang): string => (lang === 'hr' ? f.hr ?? f.en : f.en);
/** Short display name used everywhere in lists. */
export const displayFood = (f: Food, lang: Lang): string => displayName(foodName(f, lang), f.id);

/** Household portion choices: skip duplicates and absurd ones, at most 5. */
export function portionChoices(food: Food, t: (k: string) => string, lang: Lang): { key: string; label: string; grams: number; portion: Portion }[] {
  const seen = new Set<string>();
  const out: { key: string; label: string; grams: number; portion: Portion }[] = [];
  for (const p of food.portions) {
    if (!(p.grams > 0)) continue;
    const label = lang === 'hr' && p.unit !== 'other' ? `${p.qty} ${t(`food.unit.${p.unit}`)}` : p.label.replace(/\s+/g, ' ').trim();
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ key: `${p.unit}-${p.qty}-${p.grams}`, label, grams: Math.round(p.grams * 10) / 10, portion: p });
    if (out.length >= 5) break;
  }
  return out;
}

/** Typical single dry serving (g) for energy-dense staples that have no sensible household portion. */
const DRY_SERVING: Partial<Record<Food['category'], number>> = { nuts_seeds: 30, grain: 50, cereal: 50 };

/**
 * Default portion: (1) what she logged last time; (2) the first household portion that is a plausible single serving
 * (at most 100 g for energy-dense foods over 300 kcal/100 g such as dry oats, nuts and seeds; at most 250 g otherwise);
 * (3) a typical dry serving for grains, cereals, nuts and seeds; else 100 g. Never a huge unit like a cup of dry oats.
 */
export function defaultGrams(food: Food, lastGrams?: number): number {
  if (lastGrams && lastGrams > 0) return lastGrams;
  const dense = (food.nutrients.kcal ?? 0) > 300;
  const max = dense ? 100 : 250;
  const p = food.portions.find((x) => x.grams > 0 && x.grams <= max);
  if (p) return Math.round(p.grams);
  return dense ? DRY_SERVING[food.category] ?? 100 : 100;
}

export function entryFromFood(food: Food, grams: number, meal: MealSlot, date: DateKey, time: string, name: string, portionLabel?: string, source: FoodLogEntry['source'] = 'manual', pieces?: number): NewFoodEntry {
  const nutrients = nutrientsFor(food, grams);
  return {
    date, time, meal, foodRef: { kind: 'food', id: food.id }, name, grams, ...(pieces ? { unit: 'piece' as const, pieces } : {}), ...(portionLabel ? { portionLabel } : {}),
    nutrients, kcal: Math.round(nutrients.kcal ?? 0), source,
  };
}
