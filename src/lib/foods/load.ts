import type { Food, FoodCategory, FoodIndex, FoodSource, HouseholdUnit, NameHrSource, Nutrients, AbsorbTag, DailyDozenKey } from './types.ts';
import { NUTRIENT_KEYS } from './types.ts';
import { CURATED_COMFORT_FOODS } from './curated.ts';
import { CROATIA_CURATED_FOODS } from './croatiaCurated.ts';

interface Row {
  i: string; s: 'F' | 'S' | 'O'; e: string; c: FoodCategory; n: (number | null)[];
  h?: string; hs?: 'c' | 'm' | 'o'; b?: string; p?: [string, HouseholdUnit, number, number][];
  v?: 0 | 1; g?: 0 | 1; d?: DailyDozenKey; sp?: string; gi?: number; gs?: string; gl?: number; a?: AbsorbTag[]; pr?: string; t?: string[];
}
interface Chunk { v: number; foods: Row[] }

const SOURCE: Record<Row['s'], FoodSource> = { F: 'usda-foundation', S: 'usda-sr', O: 'off' };
const HR_SRC: Record<NonNullable<Row['hs']>, NameHrSource> = { c: 'curated', m: 'machine', o: 'off' };

export function expandRow(r: Row): Food {
  const nutrients = {} as Nutrients;
  NUTRIENT_KEYS.forEach((k, idx) => { nutrients[k] = r.n[idx] ?? null; });
  return {
    id: r.i, source: SOURCE[r.s], en: r.e, hr: r.h ?? null, nameHrSource: r.hs ? HR_SRC[r.hs] : null, category: r.c, barcode: r.b ?? null,
    portions: (r.p ?? []).map(([label, unit, qty, grams]) => ({ label, unit, qty, grams })),
    nutrients, vegetarian: r.v == null ? null : r.v === 1, vegan: r.g == null ? null : r.g === 1,
    dailyDozen: r.d ?? null, plantSpecies: r.sp ?? null, gi: r.gi ?? null, giSource: r.gs ?? null, glPer100g: r.gl ?? null, absorb: r.a ?? [], priceId: r.pr ?? null, tags: r.t ?? [],
  };
}

// Dynamic imports: Vite emits each JSON as its own lazy chunk, so nothing loads until the Nutrition tab needs it.
const loadIndexJson = async () => (await import('../../data/foods/index.json')).default as unknown as FoodIndex;
const loadCore = async () => ((await import('../../data/foods/usda.json')).default as unknown as Chunk).foods.map(expandRow);
const loadProducts = async () => ((await import('../../data/foods/off.json')).default as unknown as Chunk).foods.map(expandRow);

let cache: Promise<{ index: FoodIndex; foods: Food[]; byId: Map<string, Food>; byBarcode: Map<string, Food> }> | null = null;

/** Loads and expands the whole database once (about 4k foods; chunks fetched in parallel). */
export function loadFoodDb() {
  cache ??= Promise.all([loadIndexJson(), loadCore(), loadProducts()]).then(([index, core, products]) => {
    const foods = [...CURATED_COMFORT_FOODS, ...CROATIA_CURATED_FOODS, ...core, ...products];
    const byId = new Map(foods.map((f) => [f.id, f]));
    const byBarcode = new Map<string, Food>();
    for (const f of foods) if (f.barcode && !byBarcode.has(f.barcode)) byBarcode.set(f.barcode, f);
    return { index, foods, byId, byBarcode };
  });
  return cache;
}
