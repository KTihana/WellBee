import { getFoodByBarcode, type Food } from '../foods';
import { cacheProduct, getCachedProduct } from './cache.ts';
import { fetchOffProduct, type FetchLike } from './off.ts';
import { productToFood, type ProductDraft } from './product.ts';
import { normalizeBarcode } from './validate.ts';

export type LookupResult =
  | { kind: 'found'; code: string; food: Food; from: 'cache' | 'bundled' | 'online' }
  | { kind: 'unknown'; code: string; reason: 'not-found' | 'offline' | 'off-switch' }
  | { kind: 'invalid' };

export interface LookupDeps {
  getCached: typeof getCachedProduct;
  save: (d: ProductDraft) => Promise<unknown>;
  bundled: (code: string) => Promise<Food | null>;
  fetchOff: (code: string) => Promise<ProductDraft | null>;
}

const defaults: LookupDeps = { getCached: getCachedProduct, save: cacheProduct, bundled: getFoodByBarcode, fetchOff: (c) => fetchOffProduct(c) };

/**
 * One barcode -> a product: (1) this device's product cache, (2) the bundled Croatian products, (3) Open Food Facts when she allowed it
 * (the barcode is the only thing sent), then cached for next time. Never throws: a network problem is the 'offline' reason.
 */
export async function lookupBarcode(raw: string, online: boolean, deps: Partial<LookupDeps> = {}): Promise<LookupResult> {
  const d = { ...defaults, ...deps };
  const n = normalizeBarcode(raw);
  if (!n) return { kind: 'invalid' };
  const cached = await d.getCached(n.code).catch(() => undefined);
  if (cached) return { kind: 'found', code: n.code, food: productToFood(cached), from: 'cache' };
  const bundled = await d.bundled(n.code).catch(() => null);
  if (bundled) return { kind: 'found', code: n.code, food: bundled, from: 'bundled' };
  if (!online) return { kind: 'unknown', code: n.code, reason: 'off-switch' };
  try {
    const draft = await d.fetchOff(n.code);
    if (!draft) return { kind: 'unknown', code: n.code, reason: 'not-found' };
    await d.save(draft).catch(() => undefined); // a failed cache write must not lose the result
    return { kind: 'found', code: n.code, food: productToFood(draft), from: 'online' };
  } catch {
    return { kind: 'unknown', code: n.code, reason: 'offline' };
  }
}
