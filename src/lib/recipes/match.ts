import { freshness } from '../inventory/freshness.ts';
import { matchFood } from '../inventory/shelfLife.ts';
import type { RecipeIng, RecipeView } from './types.ts';

/** What is in the fridge or pantry, as far as matching needs. */
export interface Stock { name: string; priceId?: string; expiry?: string }

/** Different price-foods ids that are the same thing in a kitchen. */
const SAME: string[][] = [['eggs_10', 'eggs_freerange', 'eggs_organic'], ['broccoli', 'frozen_broccoli'], ['chickpeas_canned', 'chickpeas_dry'], ['cauliflower', 'frozen_cauliflower'], ['plain_yogurt', 'greek_yogurt'], ['oats_rolled', 'oat_bran']];
const family = (id: string): string => SAME.find((g) => g.includes(id))?.[0] ?? id;

/** The price-foods id an ingredient or stock item stands for (explicit id first, then its name). */
export const idOf = (x: { name: string; priceId?: string }): string | null => x.priceId ?? matchFood(x.name)?.id ?? null;

export interface RecipeMatch { recipe: RecipeView; have: RecipeIng[]; missing: RecipeIng[]; /** stock items this recipe would use that are due soon */ soon: string[]; ready: boolean }

/** Which ingredients are at home. Staples (salt, oil, spices) count as at home. */
export function matchRecipe(recipe: RecipeView, stock: Stock[], today: string): RecipeMatch {
  const stockIds = new Map<string, Stock>();
  for (const s of stock) { const id = idOf(s); if (id) stockIds.set(family(id), s); }
  const have: RecipeIng[] = [], missing: RecipeIng[] = [], soon: string[] = [];
  for (const ing of recipe.ingredients) {
    const id = idOf(ing);
    const hit = id ? stockIds.get(family(id)) : undefined;
    if (ing.staple || hit) have.push(ing); else missing.push(ing);
    if (hit && !ing.staple) { const f = freshness(hit.expiry, today).state; if (f === 'soon' || f === 'today') soon.push(hit.name); }
  }
  return { recipe, have, missing, soon, ready: missing.length === 0 };
}

export interface Cook { ready: RecipeMatch[]; almost: RecipeMatch[] }

/** "Cook with what you have": recipes fully covered first, then the ones that need one or two buys; use-soon items rank first, then fewer missing. Nothing is shown if it uses no stock at all. */
export function cookWithWhatYouHave(recipes: RecipeView[], stock: Stock[], today: string, limit = { ready: 6, almost: 6 }): Cook {
  const all = recipes.map((r) => matchRecipe(r, stock, today)).filter((m) => m.have.some((i) => !i.staple));
  const rank = (a: RecipeMatch, b: RecipeMatch) => b.soon.length - a.soon.length || a.missing.length - b.missing.length || b.have.length - a.have.length || a.recipe.name.localeCompare(b.recipe.name);
  return {
    ready: all.filter((m) => m.ready).sort(rank).slice(0, limit.ready),
    almost: all.filter((m) => !m.ready && m.missing.length <= 2).sort(rank).slice(0, limit.almost),
  };
}
