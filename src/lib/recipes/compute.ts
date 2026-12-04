import { nutrientTotals, type Food, type NutrientKey, type Nutrients } from '../foods/index.ts';

export interface PerServing { nutrients: Nutrients; kcal: number; protein: number; carbs: number; fat: number; grams: number; /** some ingredient lacked kcal */ incomplete: boolean }

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Nutrients per serving for ingredient amounts. Unknown stays null (never 0); kcal / protein / carbs / fat are 0 only when nothing is known. */
export function perServing(items: { food: Food; grams: number }[], servings: number): PerServing {
  const s = servings > 0 ? servings : 1;
  const byId = new Map(items.map((i) => [i.food.id, i.food]));
  const t = nutrientTotals(items.map((i) => ({ foodId: i.food.id, grams: i.grams })), byId);
  const nutrients = Object.fromEntries(Object.entries(t.totals).map(([k, v]) => [k, v == null ? null : r1(v / s)])) as Nutrients;
  const n = (k: NutrientKey) => nutrients[k] ?? 0;
  return { nutrients, kcal: Math.round(n('kcal')), protein: r1(n('protein')), carbs: r1(n('carbs')), fat: r1(n('fat')), grams: Math.round(t.grams / s), incomplete: t.unknownCount.kcal > 0 };
}
