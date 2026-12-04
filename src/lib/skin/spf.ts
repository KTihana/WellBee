import type { SkinProduct } from '../db/entities.ts';

/**
 * SPF of a product (optional, stored on `info.spf`; `info.spfPlus` for the "50+" label; `info.uva` for the UVA mark). Backward compatible: old products have none.
 * Sources for the nudge: the NHS says a sunscreen should have SPF 30 or higher and at least 4-star UVA (nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety),
 * and to consider protecting skin from UV index 3 (the same threshold WHO uses, see uv.ts). Several layered SPF products are NOT added up (dermatologists:
 * three SPF 30 layers are one SPF 30), so a routine's SPF is the highest one in it.
 */
export const SPF_CHIPS = [15, 20, 30, 50] as const;
export const UVA_MARKS = ['UVA', 'PA+', 'PA++', 'PA+++', 'PA++++'] as const;
/** Lowest SPF the NHS names for everyday use. */
export const NHS_SPF = 30;

type SpfInfo = Pick<SkinProduct, 'name' | 'info'>;

/** "SPF 50", "SPF50+", "spf 30" in a product name -> 50 / 50 / 30 (and whether it had a plus). null when the name has none. */
export function parseSpf(name: string): { spf: number; plus: boolean } | null {
  const m = /\bspf\s*[-:]?\s*(\d{1,3})(\s*\+)?/i.exec(name);
  if (!m) return null;
  const spf = Number(m[1]);
  return spf >= 2 && spf <= 100 ? { spf, plus: !!m[2] } : null;
}

/** The product's SPF: what is stored, else what its name says. null = none. */
export function spfOf(p: SpfInfo): number | null {
  const s = p.info?.spf;
  if (typeof s === 'number' && s > 0) return s;
  return parseSpf(p.name)?.spf ?? null;
}
export const spfPlusOf = (p: SpfInfo): boolean => (typeof p.info?.spf === 'number' ? !!p.info.spfPlus : !!parseSpf(p.name)?.plus);
/** "SPF 50" / "SPF 50+" */
export const spfLabel = (spf: number, plus = false): string => `SPF ${spf}${plus ? '+' : ''}`;
export const spfTextOf = (p: SpfInfo): string | null => { const s = spfOf(p); return s ? spfLabel(s, spfPlusOf(p)) : null; };

/** The highest SPF among the products of a routine (layers are not added up); null when none has one. */
export function highestSpf(products: readonly SpfInfo[]): number | null {
  const v = products.map(spfOf).filter((n): n is number => n != null);
  return v.length ? Math.max(...v) : null;
}

/** The calm line: UV index 3+ today and the morning routine's highest SPF is known and below 30. */
export const spfNudge = (uvToday: number, morning: readonly SpfInfo[]): boolean => {
  const h = highestSpf(morning);
  return Math.round(uvToday) >= 3 && h != null && h < NHS_SPF;
};

/** The quiet line under a sunscreen step she left out on purpose: only with a live UV index of 3 or more (WHO: sun protection from UV 3). Returns the UV to show, else null. */
export const skippedSpfUv = (skipped: boolean, uvToday: number | undefined): number | null => (skipped && uvToday != null && Math.round(uvToday) >= 3 ? Math.round(uvToday) : null);

/** Info to store for a catalog or typed product: SPF from the name when it says one. */
export function withNameSpf<T extends { spf?: number; spfPlus?: boolean }>(name: string, info: T): T {
  if (info.spf) return info;
  const p = parseSpf(name);
  return p ? { ...info, spf: p.spf, spfPlus: p.plus || undefined } : info;
}
