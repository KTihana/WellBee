import { useEffect, useMemo, useState } from 'react';
import { getFood, getFoodForPriceId, type Food } from '../../lib/foods';
import type { Recipe } from '../../lib/db/entities.ts';
import { perServing, type PerServing } from '../../lib/recipes/compute.ts';
import { starterRecipes } from '../../lib/recipes/starter.ts';
import { groupsOf } from '../../lib/recipes/groups.ts';
import type { RecipeIng, RecipeView } from '../../lib/recipes/types.ts';
import { useLog } from '../../lib/log';

/** The food behind an ingredient (food-database id, or the price-foods id of a starter recipe). */
export async function foodOf(ing: RecipeIng): Promise<Food | null> {
  if (ing.foodId) { const f = await getFood(ing.foodId); if (f) return f; }
  return ing.priceId ? getFoodForPriceId(ing.priceId) : null;
}

export const mineToView = (r: Recipe): RecipeView => {
  const ingredients = r.ingredients.map((i) => ({ name: i.name, grams: i.grams, foodId: i.foodRef, priceId: i.priceId }));
  return { id: r.id, source: 'mine', name: r.name, servings: r.servings, steps: r.steps, ingredients, groups: groupsOf(ingredients) };
};

/** Starter recipes (bundled) plus the user's own, in the app language. */
export function useRecipeViews(lang: 'en' | 'hr') {
  const mine = useLog('recipes');
  const starter = useMemo(() => starterRecipes(lang), [lang]);
  const own = useMemo(() => mine.items.map(mineToView), [mine.items]);
  return { starter, own, all: useMemo(() => [...own, ...starter], [own, starter]), log: mine };
}

export interface Resolved { ing: RecipeIng; food: Food | null }
export async function resolveAll(r: RecipeView): Promise<Resolved[]> {
  return Promise.all(r.ingredients.map(async (ing) => ({ ing, food: await foodOf(ing) })));
}
export function nutritionOf(rs: Resolved[], servings: number): PerServing {
  return perServing(rs.filter((x): x is { ing: RecipeIng; food: Food } => !!x.food).map((x) => ({ food: x.food, grams: x.ing.grams })), servings);
}

const perCache = new Map<string, PerServing>();
const keyOf = (r: RecipeView) => `${r.id}:${r.servings}:${r.ingredients.map((i) => `${i.foodId ?? i.priceId}${i.grams}`).join(',')}`;
async function fill(list: RecipeView[]): Promise<void> {
  await Promise.all(list.map(async (r) => { const k = keyOf(r); if (!perCache.has(k)) perCache.set(k, nutritionOf(await resolveAll(r), r.servings)); }));
}
const mapOf = (list: RecipeView[]) => new Map(list.filter((r) => perCache.has(keyOf(r))).map((r) => [r.id, perCache.get(keyOf(r))!] as const));
/** Work out the bundled recipes' nutrition ahead of time (WarmRunner), so Recipes opens with kcal and protein already in. */
export const warmRecipeNutrition = (lang: 'en' | 'hr') => fill(starterRecipes(lang));

/** kcal and protein per serving for a list of recipes (computed once the food data is in; remembered, so it is there at once next time). */
export function useNutrition(list: RecipeView[]): Map<string, PerServing> {
  const [map, setMap] = useState<Map<string, PerServing>>(() => mapOf(list));
  const key = list.map(keyOf).join('|');
  useEffect(() => {
    let alive = true;
    void fill(list).then(() => { if (alive) setMap(mapOf(list)); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}
