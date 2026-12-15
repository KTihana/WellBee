import type { DateKey, FoodLogEntry, MealSlot, SupplementStackItem } from '../db/entities.ts';
import { slotOf, type Slot } from './stack.ts';

/** Fold accents, lowercase, and strip punctuation so "Iced Coffee Protein" matches "iced coffee protein (1 scoop)". */
export function normFoodMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const tokensOf = (s: string): string[] => normFoodMatch(s).split(' ').filter((w) => w.length >= 2);

/**
 * Does a supplement name correspond to a food name?
 * Matches on exact normalized text, or when all significant tokens of the shorter name appear in the longer name
 * (requiring at least 2 tokens, or 1 token of length >= 5 so generic short words like "d3" or "mg" never false-match).
 */
export function supplementMatchesFoodName(suppName: string, foodName: string): boolean {
  const a = normFoodMatch(suppName);
  const b = normFoodMatch(foodName);
  if (!a || !b) return false;
  if (a === b) return true;
  const ta = tokensOf(suppName);
  const tb = tokensOf(foodName);
  if (!ta.length || !tb.length) return false;
  const [short, long] = ta.length <= tb.length ? [ta, new Set(tb)] : [tb, new Set(ta)];
  if (short.length === 1 && short[0].length < 5) return false;
  return short.every((w) => long.has(w));
}

/** Food entries on the same day that match a given supplement. */
export function matchingFoodEntries(s: Pick<SupplementStackItem, 'name'>, entries: readonly FoodLogEntry[]): FoodLogEntry[] {
  return entries.filter((e) => !e.deletedAt && supplementMatchesFoodName(s.name, e.name));
}

/** True when a supplement name clearly describes a calorie/macro-bearing food powder or shake (e.g. protein powder, iced coffee protein). */
export const FOOD_LIKE_SUPP_RE = /\b(protein\w*|whey|casein|shake|gainer|meal\s*replacement|collagen\s*powder|greens\s*powder|smoothie)\b/i;

export const isFoodLikeSupplement = (name: string): boolean => FOOD_LIKE_SUPP_RE.test(normFoodMatch(name));

/** Default Nutrition meal slot for a supplement's time-of-day slot. */
export function mealForSuppSlot(slot: Slot): MealSlot {
  if (slot === 'morning') return 'breakfast';
  if (slot === 'food') return 'lunch';
  return 'dinner';
}

/**
 * Find the most recent past food log entry matching a supplement so we can reuse the user's exact meal, portion, and macros.
 */
export function latestMatchingFood(s: Pick<SupplementStackItem, 'name'>, allEntries: readonly FoodLogEntry[]): FoodLogEntry | undefined {
  let best: FoodLogEntry | undefined;
  for (const e of allEntries) {
    if (e.deletedAt || !supplementMatchesFoodName(s.name, e.name)) continue;
    if (!best || e.date > best.date || (e.date === best.date && (e.createdAt ?? '') > (best.createdAt ?? ''))) {
      best = e;
    }
  }
  return best;
}

/** Build a FoodLogEntry payload from a supplement's stored per-100g nutrition (e.g. Bio Weizenkeime 367 kcal/100g). */
export function supplementNutritionEntry(
  s: SupplementStackItem,
  date: DateKey,
  time: string,
): Omit<FoodLogEntry, 'id' | 'createdAt' | 'updatedAt'> | null {
  if (!(s.kcalPer100 && s.kcalPer100 > 0)) return null;
  const grams = s.dose > 0 && /^(g|gr|grams?|ml)$/i.test(s.doseUnit.trim())
    ? Math.round(s.dose)
    : s.dose > 0 && s.scoopG && s.scoopG > 0
      ? Math.round(s.dose * s.scoopG)
      : 30;
  const scale = grams / 100;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const kcal = Math.round(s.kcalPer100 * scale);
  const nutrients: FoodLogEntry['nutrients'] = { kcal };
  if (s.proteinPer100 != null && s.proteinPer100 >= 0) nutrients.protein = r1(s.proteinPer100 * scale);
  if (s.carbsPer100 != null && s.carbsPer100 >= 0) nutrients.carbs = r1(s.carbsPer100 * scale);
  if (s.fatPer100 != null && s.fatPer100 >= 0) nutrients.fat = r1(s.fatPer100 * scale);
  return {
    date,
    time,
    meal: mealForSuppSlot(slotOf(s)),
    foodRef: { kind: 'custom' },
    name: s.name.trim(),
    grams,
    nutrients,
    kcal,
    source: 'manual',
  };
}

/** Build a fallback FoodLogEntry payload for a food-like supplement (e.g. protein powder) when no prior food entry or DB hit exists. */
export function fallbackProteinEntry(s: SupplementStackItem, date: DateKey, time: string): Omit<FoodLogEntry, 'id' | 'createdAt' | 'updatedAt'> {
  const grams = s.dose > 0 && /^(g|gr|grams?|ml)$/i.test(s.doseUnit.trim()) ? Math.round(s.dose) : 30;
  const scale = grams / 30;
  const kcal = Math.round(115 * scale);
  const protein = Math.round(23 * scale * 10) / 10;
  const carbs = Math.round(3 * scale * 10) / 10;
  const fat = Math.round(1.5 * scale * 10) / 10;
  return {
    date,
    time,
    meal: mealForSuppSlot(slotOf(s)),
    foodRef: { kind: 'custom' },
    name: s.name.trim(),
    grams,
    nutrients: { kcal, protein, carbs, fat },
    kcal,
    source: 'manual',
  };
}
