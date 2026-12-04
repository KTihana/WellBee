/** Shared by Skin care and Hair care: the bundled brand and product catalog, the ingredient knowledge base, barcode lookup and ingredient-photo parsing. */
export type CatalogKind = 'skin' | 'hair' | 'teeth';

export interface CatalogBrand { id: string; name: string }
export interface CatalogProduct {
  brand: string; brandName: string; name: string;
  /** SkinProductType (skin catalog) or HairProductType (hair catalog) */
  type: string;
  /** sun protection factor where the brand's own page states one */
  spf?: number;
  /** EAN or UPC as printed, empty when unknown */
  ean: string;
  /** ingredient list in INCI order, empty when we have no verified list (scan it instead) */
  inci: string[];
  /** where the list comes from: the brand's own page, Open Beauty Facts, read from a photo of the pack (no link), or nothing */
  source: { kind: 'brand' | 'obf' | 'photo' | 'none'; url: string };
}
export interface Catalog { kind: CatalogKind; brands: CatalogBrand[]; products: CatalogProduct[] }

export interface Bilingual { en: string; hr: string }
export interface KnowledgeSource { pmid?: string; url?: string; label?: string }
export interface KnowledgeEntry {
  id: string; kind: 'skin' | 'hair' | 'both';
  /** lowercase INCI names; a leading "=" means the whole ingredient must equal it */
  names: string[];
  label: Bilingual; does: Bilingual; good: Bilingual; caution?: Bilingual;
  /** "caution" entries are drawn in the warning tone */
  flag?: 'caution';
  sources: KnowledgeSource[];
}

export interface ParsedIngredient { /** cleaned display name */ name: string; /** what the text said, before OCR fixes */ raw: string; fixed: boolean }
