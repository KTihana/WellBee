import { normalizeBarcode } from '../barcode/validate.ts';
import { normName } from './knowledge.ts';
import type { Catalog, CatalogKind, CatalogProduct } from './types.ts';

type Row = [brand: string, name: string, type: string, ean: string, inci: string, src: string, spf?: number];
interface File { brands: { id: string; name: string }[]; products: Row[] }

const cache: Partial<Record<CatalogKind, Promise<Catalog>>> = {};
/** The bundled lists are stored joined with "|" (ingredient names may contain commas). */
export const splitInci = (s: string): string[] => s.split('|').map((x) => x.trim()).filter(Boolean);

export function build(kind: CatalogKind, f: File): Catalog {
  const names = new Map(f.brands.map((b) => [b.id, b.name]));
  const products: CatalogProduct[] = f.products.map(([brand, name, type, ean, inci, src, spf]) => ({
    brand, brandName: names.get(brand) ?? brand, name, type, ean, inci: splitInci(inci), ...(spf ? { spf } : {}),
    source: src === 'photo' ? { kind: 'photo', url: '' } : src.startsWith('obf:') ? { kind: 'obf', url: `https://world.openbeautyfacts.org/product/${src.slice(4)}` } : src ? { kind: 'brand', url: src } : { kind: 'none', url: '' },
  }));
  return { kind, brands: f.brands, products };
}

/** The bundled catalog (lazy: one chunk per kind, loaded when the add-product sheet opens). Brands come most popular first. */
export function loadCatalog(kind: CatalogKind): Promise<Catalog> {
  cache[kind] ??= (kind === 'skin' ? import('../../data/skin/products.json') : kind === 'teeth' ? import('../../data/teeth/products.json') : import('../../data/hair/products.json')).then((m) => build(kind, m.default as unknown as File));
  return cache[kind]!;
}

/** Brands matching what was typed (accents and case ignored); an empty query keeps the popular-first order. */
export function searchBrands(c: Catalog, q: string) {
  const n = normName(q);
  return n ? c.brands.filter((b) => normName(b.name).includes(n) || b.id.replace(/-/g, ' ').includes(n)) : c.brands;
}
export const productsOf = (c: Catalog, brandId: string): CatalogProduct[] => c.products.filter((p) => p.brand === brandId);
/** Search across brands: "ordinary niacin" finds The Ordinary Niacinamide. Every word must appear in "brand name". */
export function searchProducts(c: Catalog, q: string, limit = 30): CatalogProduct[] {
  const words = normName(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  return c.products.filter((p) => { const hay = ` ${normName(`${p.brandName} ${p.name}`)} `; return words.every((w) => hay.includes(w)); }).slice(0, limit);
}

/** Digits only, without leading zeros: EAN-13 "0769915195712" and UPC-A "769915195712" are the same product. */
const key = (code: string): string => code.replace(/\D/g, '').replace(/^0+/, '');
/** The bundled product with this barcode (any of EAN-13, UPC-A, EAN-8 spellings), or null. */
export function findByBarcode(c: Catalog, raw: string): CatalogProduct | null {
  const n = normalizeBarcode(raw);
  const k = key(n?.code ?? raw);
  return k ? c.products.find((p) => p.ean && key(p.ean) === k) ?? null : null;
}
