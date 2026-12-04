import type { ProductInfo } from '../../lib/db/entities.ts';
import { guessHairType } from '../../lib/hair/catalog.ts';
import { withNameSpf } from '../../lib/skin/spf.ts';
import { guessType } from '../../lib/skin/catalog.ts';
import { guessTeethType } from '../../lib/teethCatalog.ts';
import type { CatalogKind, CatalogProduct } from '../../lib/products/types.ts';
import { defaultBox } from '../../lib/products/storage.ts';

/** A product ready to be saved on the shelf or the shopping list: the name, a guessed type, and whatever we know. */
export interface ProductDraft { name: string; type: string; info: ProductInfo }

export const guessTypeFor = (kind: CatalogKind, name: string): string => (kind === 'skin' ? guessType(name) : kind === 'teeth' ? guessTeethType(name) : guessHairType(name));

/** Catalog or barcode hit -> draft. The brand is kept apart from the name ("Niacinamide 10% + Zinc 1%" by "The Ordinary"). */
export function draftFromCatalog(p: CatalogProduct): ProductDraft {
  const info: ProductInfo = withNameSpf(p.name, { brand: p.brandName || undefined, type: p.type, barcode: p.ean || undefined, ...(p.spf ? { spf: p.spf } : {}) });
  if (p.inci.length) { info.ingredients = p.inci; info.ingredientsUrl = p.source.url; }
  if (defaultBox(p.name, p.brandName) === 'fridge') info.storage = 'fridge';
  return { name: p.name, type: p.type, info };
}
export const draftFromName = (kind: CatalogKind, name: string): ProductDraft => ({ name: name.trim(), type: guessTypeFor(kind, name), info: withNameSpf<ProductInfo>(name, defaultBox(name) === 'fridge' ? { storage: 'fridge' } : {}) });
/** The name as shown in lists: brand first when it is not already in the name. */
export const fullName = (name: string, brand?: string): string => (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name);
