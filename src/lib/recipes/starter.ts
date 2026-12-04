import starter from '../../data/recipes/starter.json';
import foods from '../../data/foods/price-foods.json';
import type { MealSlot } from '../db/entities.ts';
import { groupsOf, isWholeFood } from './groups.ts';
import type { RecipeView } from './types.ts';

type Lang = 'en' | 'hr';
interface Row { id: string; min: number; servings: number; meal: MealSlot; en: { name: string; steps: string[] }; hr: { name: string; steps: string[] }; ings: [string, number, string?][] }
interface PriceFood { id: string; en: string; hr: string }

const NAMES = new Map((foods as PriceFood[]).map((f) => [f.id, f]));
/** "Rocket (arugula)" -> "Rocket"; "Jaja (10 kom, M/L)" -> "Jaja". */
export const tidyName = (s: string): string => s.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

/** The bundled starter recipes in one language. Never copied into the store unless the user saves their own version. */
export function starterRecipes(lang: Lang): RecipeView[] {
  return (starter as Row[]).map((r) => {
    const ingredients = r.ings.map(([p, g, s]) => ({ name: tidyName(NAMES.get(p)?.[lang] ?? p), grams: g, priceId: p, staple: s === 's' || undefined }));
    return { id: r.id, source: 'starter' as const, name: r[lang].name, servings: r.servings, minutes: r.min, meal: r.meal, steps: r[lang].steps, ingredients, groups: groupsOf(ingredients), wholeFood: isWholeFood(ingredients) };
  });
}
