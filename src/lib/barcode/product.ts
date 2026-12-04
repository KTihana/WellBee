import type { Entity } from '../db/entities.ts';
import { NUTRIENT_KEYS, type Food, type NutrientKey, type Nutrients, type Portion } from '../foods/types.ts';

/** Why a product may not be vegetarian (read from Open Food Facts ingredient tags; never a promise either way). */
export type VegDoubt = 'gelatin' | 'carmine' | 'rennet' | 'animal';

/**
 * A scanned product kept on this device (encrypted store `products`, id `bc-<code>`): fetched from Open Food Facts or typed in by hand.
 * `nutrients` holds per 100 g values; a missing key means unknown (never 0).
 */
export interface Product extends Entity {
  code: string;
  name: string;
  nameHr?: string;
  brand?: string;
  nutrients: Partial<Record<NutrientKey, number>>;
  /** One serving in grams (Open Food Facts serving_quantity), and the whole pack in grams when it says so. */
  servingG?: number;
  packG?: number;
  vegDoubt?: VegDoubt;
  source: 'off' | 'manual';
}

export const productId = (code: string) => `bc-${code}`;

/** What the lookup returns before it is stored. */
export type ProductDraft = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

const VEG_TAG: Record<VegDoubt, string> = { gelatin: 'veg-doubt-gelatin', carmine: 'veg-doubt-carmine', rennet: 'veg-doubt-rennet', animal: 'veg-doubt-animal' };

/** The app's food model for a product, so the normal portion step, logging and nutrient maths work unchanged. */
export function productToFood(p: ProductDraft | Product): Food {
  const nutrients = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) { const v = p.nutrients[k]; nutrients[k] = typeof v === 'number' && Number.isFinite(v) ? v : null; }
  const portions: Portion[] = [];
  if (p.servingG && p.servingG > 0) portions.push({ label: `1 serving (${Math.round(p.servingG * 10) / 10} g)`, unit: 'serving', qty: 1, grams: p.servingG });
  if (p.packG && p.packG > 0 && p.packG !== p.servingG) portions.push({ label: `Pack (${Math.round(p.packG * 10) / 10} g)`, unit: 'other', qty: 1, grams: p.packG });
  const brand = p.brand ? ` (${p.brand})` : '';
  const en = `${p.name}${brand}`;
  return {
    id: productId(p.code), source: 'off', en, hr: p.nameHr ? `${p.nameHr}${brand}` : null, nameHrSource: p.nameHr ? 'off' : null,
    category: 'other', barcode: p.code, portions, nutrients, vegetarian: null, vegan: null,
    dailyDozen: null, plantSpecies: null, gi: null, giSource: null, glPer100g: null, absorb: [], priceId: null,
    tags: p.vegDoubt ? [VEG_TAG[p.vegDoubt]] : [],
  };
}
