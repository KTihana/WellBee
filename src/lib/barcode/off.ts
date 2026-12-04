import { normalizeBarcode } from './validate.ts';
import type { ProductDraft, VegDoubt } from './product.ts';
import type { NutrientKey } from '../foods/types.ts';

/** Open Food Facts API v2. Only the barcode goes in the URL; nothing else about her is sent. Data: ODbL, credited in Settings > About. */
export const OFF_HOST = 'https://world.openfoodfacts.org';
export const OFF_USER_AGENT = 'WellBee/1.0';
export const OFF_FIELDS = 'product_name,product_name_hr,brands,nutriments,serving_quantity,quantity,ingredients_tags,ingredients_analysis_tags,labels_tags';

export interface OffProduct {
  product_name?: string; product_name_hr?: string; brands?: string;
  nutriments?: Record<string, unknown>;
  serving_quantity?: number | string; quantity?: string;
  ingredients_tags?: string[]; ingredients_analysis_tags?: string[]; labels_tags?: string[];
}
export interface OffResponse { status?: number; code?: string; product?: OffProduct }

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? (v.trim() === '' ? NaN : Number(v.replace(',', '.'))) : v; // "" is unknown, not 0
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** [OFF nutriments key (grams per 100 g), our key, factor to our unit, max plausible value]. */
const MAP: [string, NutrientKey, number, number][] = [
  ['proteins_100g', 'protein', 1, 100], ['carbohydrates_100g', 'carbs', 1, 100], ['fat_100g', 'fat', 1, 100],
  ['fiber_100g', 'fibre', 1, 100], ['sugars_100g', 'sugars', 1, 100], ['saturated-fat_100g', 'satFat', 1, 100],
  ['potassium_100g', 'k', 1000, 5000], ['calcium_100g', 'ca', 1000, 5000], ['iron_100g', 'fe', 1000, 100], ['zinc_100g', 'zn', 1000, 100],
  ['magnesium_100g', 'mg', 1000, 2000], ['iodine_100g', 'i', 1e6, 5000], ['selenium_100g', 'se', 1e6, 1000],
  ['vitamin-b12_100g', 'b12', 1e6, 1000], ['vitamin-b9_100g', 'folate', 1e6, 5000], ['vitamin-d_100g', 'vitD', 1e6, 1000],
  ['vitamin-c_100g', 'vitC', 1000, 5000], ['vitamin-a_100g', 'vitA', 1e6, 50000], ['vitamin-e_100g', 'vitE', 1000, 1000], ['vitamin-k_100g', 'vitK', 1e6, 5000],
  ['caffeine_100g', 'caffeine', 1000, 1000],
];

/** Per 100 g nutrients from OFF `nutriments`. Missing or implausible values stay out (unknown), never 0. */
export function mapNutriments(n: Record<string, unknown> | undefined): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  if (!n) return out;
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === undefined) { const kj = num(n['energy-kj_100g'] ?? n['energy_100g']); if (kj !== undefined) kcal = kj / 4.184; }
  if (kcal !== undefined && kcal <= 900) out.kcal = Math.round(kcal * 10) / 10;
  for (const [src, key, factor, max] of MAP) {
    const v = num(n[src]);
    if (v === undefined) continue;
    const x = v * factor;
    if (x <= max) out[key] = Math.round(x * 1000) / 1000;
  }
  // Sodium: the label's salt (g) x 400 = mg sodium; some products list sodium (g) directly.
  const na = num(n['sodium_100g']);
  const salt = num(n['salt_100g']);
  if (na !== undefined && na <= 40) out.na = Math.round(na * 1000);
  else if (salt !== undefined && salt <= 100) out.na = Math.round(salt * 400);
  return out;
}

/** Grams from "400 g", "1,5 kg", "250 ml" (ml counted as g). Null when there is no clear single amount. */
export function parseQuantityG(q: string | undefined): number | undefined {
  const m = q?.trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|dl|ml)\b/);
  if (!m) return undefined;
  const v = Number(m[1].replace(',', '.'));
  const g = ({ kg: v * 1000, g: v, l: v * 1000, dl: v * 100, cl: v * 10, ml: v } as Record<string, number>)[m[2]];
  return g > 0 && g <= 5000 ? g : undefined;
}

const ANIMAL: [VegDoubt, RegExp][] = [
  ['gelatin', /^(en:)?(gelatin|gelatine|pork-gelatin|beef-gelatin|fish-gelatin)$/],
  ['carmine', /^(en:)?(carmine|cochineal|e120|carminic-acid)$/],
  ['rennet', /^(en:)?(animal-rennet|calf-rennet|rennet)$/],
];

/** Gelatin, carmine or animal rennet in the ingredients (or OFF says non-vegetarian), unless the pack is labelled vegetarian or vegan. */
export function vegDoubt(p: OffProduct): VegDoubt | undefined {
  const labels = p.labels_tags ?? [];
  if (labels.some((l) => /^en:(vegetarian|vegan)$/.test(l))) return undefined;
  const ing = p.ingredients_tags ?? [];
  for (const [kind, re] of ANIMAL) if (ing.some((t) => re.test(t))) return kind;
  if ((p.ingredients_analysis_tags ?? []).includes('en:non-vegetarian')) return 'animal';
  return undefined;
}

/** OFF product JSON -> our draft. Null when the product is unknown, or has neither a name nor any nutrition values. */
export function mapOffProduct(res: OffResponse | null | undefined, code: string): ProductDraft | null {
  const p = res?.product;
  if (!p || res?.status === 0) return null;
  const nutrients = mapNutriments(p.nutriments);
  const brand = p.brands?.split(',')[0]?.trim() || undefined;
  const name = p.product_name?.trim() || p.product_name_hr?.trim() || brand || '';
  if (!name || (!Object.keys(nutrients).length && !p.product_name && !p.product_name_hr)) return null;
  const serving = num(p.serving_quantity);
  const draft: ProductDraft = { code, name, nutrients, source: 'off' };
  const hr = p.product_name_hr?.trim();
  if (hr && hr !== name) draft.nameHr = hr;
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) draft.brand = brand;
  if (serving && serving > 0 && serving <= 1000) draft.servingG = serving;
  const pack = parseQuantityG(p.quantity);
  if (pack && pack <= 1000) draft.packG = pack;
  const doubt = vegDoubt(p);
  if (doubt) draft.vegDoubt = doubt;
  return draft;
}

export type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

/** Ask Open Food Facts about one barcode. Resolves null for "not found", throws on network/server errors (caller shows "can't reach"). */
export async function fetchOffProduct(rawCode: string, fetchImpl: FetchLike = (u, i) => fetch(u, i), signal?: AbortSignal): Promise<ProductDraft | null> {
  const n = normalizeBarcode(rawCode);
  if (!n) return null;
  const res = await fetchImpl(`${OFF_HOST}/api/v2/product/${n.code}?fields=${OFF_FIELDS}`, { headers: { 'User-Agent': OFF_USER_AGENT }, signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`off ${res.status}`);
  return mapOffProduct((await res.json()) as OffResponse, n.code);
}
