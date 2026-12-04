import type { MealSlot } from '../db/entities.ts';
import type { FoodGroup } from './groups.ts';

/** One ingredient of a recipe. Starter recipes carry a price-foods id (`priceId`); the user's own carry a food-database id (`foodId`). */
export interface RecipeIng { name: string; grams: number; foodId?: string; priceId?: string; /** salt, oil, spices: assumed at home, never "missing" */ staple?: boolean }

/** A recipe as the screens see it, whether it is bundled (starter) or the user's own (`recipes` store). */
export interface RecipeView {
  id: string; source: 'starter' | 'mine'; name: string; servings: number; minutes?: number; meal?: MealSlot; ingredients: RecipeIng[]; steps: string[];
  /** food groups covered (from the ingredients) */
  groups?: FoodGroup[];
  /** whole-food plant-based: no added oil, salt, sugar, soy sauce, eggs or dairy */
  wholeFood?: boolean;
}
