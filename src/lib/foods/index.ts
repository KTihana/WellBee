import { loadFoodDb } from './load.ts';
import { buildFoodSearch, searchFoods, type FoodSearchIndex } from './search.ts';
import { nutrientTotals } from './totals.ts';
import type { Food, FoodAmount, FoodHit, FoodIndex, NutrientTotals } from './types.ts';

export * from './types.ts';
export { nutrientTotals, nutrientsFor, glycemicLoad } from './totals.ts';
export { loadFoodDb } from './load.ts';

let searchIdx: Promise<FoodSearchIndex> | null = null;

/** Lazy, cached. Everything async because the data chunks are fetched on first use. */
export const foodIndexInfo = async (): Promise<FoodIndex> => (await loadFoodDb()).index;
export async function getFood(id: string): Promise<Food | null> {
  const f = (await loadFoodDb()).byId.get(id) ?? null;
  if (f || !id.startsWith('bc-')) return f;
  // A scanned product kept on this device (src/lib/barcode); imported lazily so the food DB stays free of the encrypted store.
  const { getCachedProduct } = await import('../barcode/cache.ts');
  const { productToFood } = await import('../barcode/product.ts');
  const p = await getCachedProduct(id.slice(3)).catch(() => undefined);
  return p ? productToFood(p) : null;
}
export const getFoodByBarcode = async (code: string): Promise<Food | null> => (await loadFoodDb()).byBarcode.get(code.trim()) ?? null;
/** Food for a price-foods.json id (e.g. "banana"), or null when no nutrient data exists for it. */
export async function getFoodForPriceId(priceId: string): Promise<Food | null> {
  const db = await loadFoodDb();
  const id = db.index.priceMap[priceId];
  return id ? db.byId.get(id) ?? null : null;
}
export async function search(query: string, limit = 20): Promise<FoodHit[]> {
  searchIdx ??= loadFoodDb().then((db) => buildFoodSearch(db.foods));
  return searchFoods(await searchIdx, query, limit);
}
export async function totalsFor(items: FoodAmount[]): Promise<NutrientTotals> {
  return nutrientTotals(items, (await loadFoodDb()).byId);
}
