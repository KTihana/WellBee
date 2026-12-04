import i18n from '../../i18n';
import { logFood } from '../nutrition/actions.ts';
import { dayKeyOf, mealForHour, timeKeyOf } from '../nutrition/diary.ts';
import type { PerServing } from '../../lib/recipes/compute.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import type { FoodNutrients, MealSlot } from '../../lib/db/entities.ts';
import { addManyToList } from '../inventory/actions.ts';
import './strings.ts';

/** Log `portions` servings of a recipe: one diary entry, meal picked by the time of day. Undo comes from the logging layer. */
export function logRecipe(r: RecipeView, p: PerServing, portions: number, now = new Date(), meal: MealSlot = mealForHour(now.getHours())) {
  const nutrients: FoodNutrients = Object.fromEntries(Object.entries(p.nutrients).map(([k, v]) => [k, v == null ? null : Math.round(v * portions * 10) / 10]));
  return logFood({
    date: dayKeyOf(now), time: timeKeyOf(now), meal, foodRef: { kind: 'recipe', id: r.id }, name: r.name, grams: p.grams * portions, servings: portions,
    portionLabel: i18n.t('rec.portionsLabel', { count: portions }) as string, nutrients, kcal: Math.round((p.nutrients.kcal ?? 0) * portions), source: 'manual',
  }, i18n.t('rec.logged', { name: r.name }) as string);
}

/** Missing ingredients onto the shopping list (store assigned by the Inventory rules). */
export const addMissing = (names: { name: string; priceId?: string }[]) => addManyToList(names);
