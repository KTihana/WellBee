import type { ProductDraft } from '../../lib/barcode/product.ts';

/** A food she types in herself ("No match" > Add yourself). Stored like a scanned product, with a code starting `own-` (food id `bc-own-...`). */
export interface OwnFoodInput {
  name: string;
  kcal: number;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  /** the numbers are for one portion of `portionG` grams (else per 100 g) */
  basis: 'portion' | 'per100';
  portionG?: number;
}
export const OWN_NAME_MAX = 60;
export const OWN_KCAL_MAX = 5000;
export const OWN_G_MAX = 1000;
export const OWN_PORTION_MAX = 2000;
export const DEFAULT_PORTION_G = 100;

const okG = (v: number | null | undefined) => v == null || (Number.isFinite(v) && v >= 0 && v <= OWN_G_MAX);
const r1 = (n: number) => Math.round(n * 10) / 10;

export function ownValid(i: OwnFoodInput): boolean {
  if (!i.name.trim() || !(Number.isFinite(i.kcal) && i.kcal >= 1 && i.kcal <= OWN_KCAL_MAX)) return false;
  if (!okG(i.protein) || !okG(i.carbs) || !okG(i.fat)) return false;
  if (i.basis === 'portion') { const g = i.portionG ?? DEFAULT_PORTION_G; return Number.isFinite(g) && g > 0 && g <= OWN_PORTION_MAX; }
  return true;
}

export const ownCode = (): string => `own-${Math.random().toString(36).slice(2, 10)}`;

/**
 * The product to store (always per 100 g, so the normal portion maths works) and the grams to log now.
 * A macro she left empty stays unknown (never 0). Per portion: the numbers are scaled to 100 g and the portion is kept as a serving.
 */
export function ownProduct(i: OwnFoodInput, code = ownCode()): { draft: ProductDraft; grams: number } {
  const portionG = i.basis === 'portion' ? (i.portionG && i.portionG > 0 ? i.portionG : DEFAULT_PORTION_G) : 100;
  const k = 100 / portionG;
  const nutrients: ProductDraft['nutrients'] = { kcal: r1(i.kcal * k) };
  for (const m of ['protein', 'carbs', 'fat'] as const) { const v = i[m]; if (v != null && Number.isFinite(v)) nutrients[m] = r1(v * k); }
  const draft: ProductDraft = { code, name: i.name.trim().slice(0, OWN_NAME_MAX), nutrients, source: 'manual', ...(i.basis === 'portion' ? { servingG: portionG } : {}) };
  return { draft, grams: portionG };
}

/** Whether a stored product is one she added herself (matched by the search and shown in her recents). */
export const isOwnCode = (code: string): boolean => code.startsWith('own-');
