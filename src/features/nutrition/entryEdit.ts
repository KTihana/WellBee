import type { EatOutSize, FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import { eatingOutEstimate, readEatOutSize, scaleNutrients } from './diary.ts';
import { entryPieceGrams, piecesToGrams } from './pieces.ts';

/** What the edit sheet hands back. Amount fields are text-free numbers; empty / 0 means "leave as it was". */
export interface EditValues {
  meal: MealSlot; time?: string; date: string; size?: EatOutSize;
  unit: 'g' | 'piece'; pieces?: number; grams?: number;
  /** grams per piece when the food has one (from the entry itself or the food database) */
  pieceGrams?: number | null;
}

const mid = ([a, b]: [number, number]) => Math.round((a + b) / 2);

/** Changes for an ate-out entry: its energy and macros are estimates by meal and size, so both feed the numbers. */
function eatOutPatch(meal: MealSlot, size: EatOutSize): Partial<FoodLogEntry> {
  const est = eatingOutEstimate(meal, size);
  return { eatingOut: est, kcal: mid(est.kcal), nutrients: { kcal: mid(est.kcal), protein: mid(est.protein), carbs: mid(est.carbs), fat: mid(est.fat) } };
}

/** The patch the edit sheet saves (pure, tested). */
export function editPatch(e: FoodLogEntry, v: EditValues): Partial<FoodLogEntry> {
  const base: Partial<FoodLogEntry> = { meal: v.meal, time: v.time || undefined, date: v.date || e.date };
  if (e.source === 'eating-out') return { ...base, ...eatOutPatch(v.meal, v.size ?? readEatOutSize(e.eatingOut?.size) ?? 'M') };
  const per = v.pieceGrams ?? entryPieceGrams(e);
  const pieces = v.unit === 'piece' && per && Number(v.pieces) > 0 ? Number(v.pieces) : undefined;
  const grams = pieces && per ? piecesToGrams(pieces, per) : Number(v.grams) > 0 ? Number(v.grams) : e.grams;
  const nutrients = scaleNutrients(e.nutrients, e.grams, grams);
  return {
    ...base, grams, nutrients, kcal: Math.round(nutrients.kcal ?? e.kcal * (grams / (e.grams || 1))), servings: undefined,
    unit: pieces ? 'piece' : undefined, pieces,
    portionLabel: grams === e.grams ? e.portionLabel : undefined,
  };
}

/** Moving to another meal: just the meal, except ate-out entries whose estimate depends on the meal. null = already there. */
export function movePatch(e: FoodLogEntry, meal: MealSlot): Partial<FoodLogEntry> | null {
  if (e.meal === meal) return null;
  if (e.source === 'eating-out') return { meal, ...eatOutPatch(meal, readEatOutSize(e.eatingOut?.size) ?? 'M') };
  return { meal };
}

/** Meal slot one step up (-1) or down (+1) the day, or null at the ends. Used by the keyboard move. */
export function neighbourMeal(order: readonly MealSlot[], meal: MealSlot, step: -1 | 1): MealSlot | null {
  return order[order.indexOf(meal) + step] ?? null;
}

/** Per-meal kcal of a day's entries. */
export function mealKcal(entries: Pick<FoodLogEntry, 'meal' | 'kcal' | 'deletedAt'>[], meal: MealSlot): number {
  return Math.round(entries.filter((e) => !e.deletedAt && e.meal === meal).reduce((s, e) => s + e.kcal, 0));
}
