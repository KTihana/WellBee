import { normalizeBarcode } from '../barcode/validate.ts';
import { findByBarcode, loadCatalog } from './catalog.ts';
import { alias, splitList, tidyCase } from './inci.ts';
import type { CatalogKind, CatalogProduct } from './types.ts';

export const OBF_HOST = 'https://world.openbeautyfacts.org';
export type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export type BarcodeResult =
  | { kind: 'found'; code: string; product: CatalogProduct; from: 'catalog' | 'online' }
  | { kind: 'unknown'; code: string; reason: 'not-found' | 'offline' | 'off-switch' }
  | { kind: 'invalid' };

interface ObfBody { status?: number; product?: { product_name?: string; brands?: string; ingredients_text?: string; ingredients_text_en?: string } }

/** Open Beauty Facts product JSON -> our shape; null when it has no name. */
export function mapObf(body: ObfBody | null | undefined, code: string, kind: CatalogKind): CatalogProduct | null {
  const p = body?.product;
  if (!p || body?.status === 0) return null;
  const brand = p.brands?.split(',')[0]?.trim() ?? '';
  let name = p.product_name?.trim() ?? '';
  if (brand && name.toLowerCase().startsWith(`${brand.toLowerCase()} `)) name = name.slice(brand.length + 1).trim();
  if (!name && !brand) return null;
  const inci = splitList((p.ingredients_text_en || p.ingredients_text || '').replace(/\.$/, '')).map((x) => alias(tidyCase(x)));
  return { brand: brand.toLowerCase().replace(/[^a-z0-9]+/g, '-'), brandName: brand, name: name || brand, type: kind === 'skin' ? 'other' : 'shampoo', ean: code, inci, source: { kind: 'obf', url: `${OBF_HOST}/product/${code}` } };
}

/** Ask Open Beauty Facts about one barcode. Only the barcode is sent: no headers, no user data (custom headers fail CORS on Safari). null = not found, throws on network/server errors. */
export async function fetchObf(code: string, kind: CatalogKind, fetchImpl: FetchLike = (u) => fetch(u)): Promise<CatalogProduct | null> {
  const res = await fetchImpl(`${OBF_HOST}/api/v2/product/${code}?fields=product_name,brands,ingredients_text,ingredients_text_en`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`obf ${res.status}`);
  return mapObf((await res.json()) as ObfBody, code, kind);
}

export interface LookupDeps { catalog: (k: CatalogKind) => ReturnType<typeof loadCatalog>; fetchObf: (code: string, kind: CatalogKind) => Promise<CatalogProduct | null> }
const defaults: LookupDeps = { catalog: loadCatalog, fetchObf: (c, k) => fetchObf(c, k) };

/** One barcode -> a product: the bundled catalog first (works offline), then Open Beauty Facts when she allowed online lookups. Never throws. */
export async function lookupProductBarcode(raw: string, kind: CatalogKind, online: boolean, deps: Partial<LookupDeps> = {}): Promise<BarcodeResult> {
  const d = { ...defaults, ...deps };
  const n = normalizeBarcode(raw);
  if (!n) return { kind: 'invalid' };
  const bundled = await d.catalog(kind).then((c) => findByBarcode(c, n.code)).catch(() => null);
  if (bundled) return { kind: 'found', code: n.code, product: bundled, from: 'catalog' };
  if (!online) return { kind: 'unknown', code: n.code, reason: 'off-switch' };
  try {
    const p = await d.fetchObf(n.code, kind);
    return p ? { kind: 'found', code: n.code, product: p, from: 'online' } : { kind: 'unknown', code: n.code, reason: 'not-found' };
  } catch { return { kind: 'unknown', code: n.code, reason: 'offline' }; }
}
