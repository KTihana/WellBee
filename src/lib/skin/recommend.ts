import { isTreatMask } from './masks.ts';
import type { SkinProduct, SkinProductType, SkinType } from '../db/entities.ts';
import type { CatalogProduct } from '../products/types.ts';
import { facetsOf } from './layering.ts';
import { highestSpf, NHS_SPF, spfOf } from './spf.ts';

/**
 * The Products tab's "Suggestions": gaps in the shelf, checked on this device. Only roles that have a source behind them:
 *  - SPF: the NHS says a sunscreen should be SPF 30 or higher (nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety); none on the shelf, or the best one is under 30.
 *  - Cleanser and moisturiser: the AAD's order of a routine starts with washing and moisturising (aad.org .../apply-skin-care-certain-order); AAD dry-skin tips: moisturise (dry skin: asked first).
 * Never a role that is already covered, never a retinoid or exfoliating acid while pregnant or trying (AAD pregnancy page), at most three, nothing for a complete shelf.
 */
export type GapId = 'noSpf' | 'lowSpf' | 'noCleanser' | 'noMoisturiser';
export interface Suggestion { id: GapId; type: string; /** a moisturiser for dry skin is asked for first */ dry?: boolean; /** wanted SPF at least */ minSpf?: number }

export interface RecInput {
  products: readonly Pick<SkinProduct, 'name' | 'type' | 'area' | 'info'>[];
  skinType?: SkinType;
  /** ids she said "Not for me" to */
  dismissed?: ReadonlySet<string>;
}

export function gaps({ products, skinType, dismissed }: RecInput): Suggestion[] {
  const face = products.filter((p) => !p.area && !isTreatMask(p)); // a mask is a treat: it neither fills nor hides a gap
  const has = (t: SkinProductType) => face.some((p) => p.type === t);
  const out: Suggestion[] = [];
  const best = highestSpf(face);
  if (best == null) { if (!has('spf')) out.push({ id: 'noSpf', type: 'spf', minSpf: NHS_SPF }); }
  else if (best < NHS_SPF) out.push({ id: 'lowSpf', type: 'spf', minSpf: NHS_SPF });
  if (!has('cleanser')) out.push({ id: 'noCleanser', type: 'cleanser' });
  if (!has('moisturiser')) out.push({ id: 'noMoisturiser', type: 'moisturiser', dry: skinType === 'dry' });
  // dry skin: the moisturiser gap comes first
  out.sort((a, b) => Number(!!b.dry) - Number(!!a.dry));
  return out.filter((s) => !dismissed?.has(s.id)).slice(0, 3);
}

/** Catalog products that fill a gap: the right type, not already on the shelf, nothing exfoliating or retinoid in pregnancy, essence first, then the SPF closest to 50, then ones with an ingredient list. */
export function matches(s: { id?: string; type: string; minSpf?: number }, catalog: readonly CatalogProduct[], shelf: readonly Pick<SkinProduct, 'name'>[], pregnancy: 'off' | 'trying' | 'pregnant' = 'off', limit = 3): CatalogProduct[] {
  const own = new Set(shelf.map((p) => p.name.toLowerCase()));
  const spfNum = (p: CatalogProduct) => spfOf({ name: p.name, info: p.spf ? { spf: p.spf } : undefined }) ?? 0;
  return catalog
    .filter((p) => p.type === s.type && !own.has(p.name.toLowerCase()))
    .filter((p) => pregnancy === 'off' || ![...facetsOf({ type: 'other', info: { ingredients: p.inci } })].some((f) => f === 'retinoid' || f === 'acid'))
    .filter((p) => !s.minSpf || spfNum(p) === 0 || spfNum(p) >= s.minSpf)
    .sort((a, b) => Number(b.brand === 'essence') - Number(a.brand === 'essence') || Math.abs((spfNum(a) || 50) - 50) - Math.abs((spfNum(b) || 50) - 50) || Number(b.inci.length > 0) - Number(a.inci.length > 0))
    .slice(0, limit);
}

/** She already has a strong active on the shelf (a retinoid or an exfoliating acid): never suggest a second one (the product match then skips them, see `matches`). */
export function ownsStrongActive(shelf: readonly Pick<SkinProduct, 'type' | 'info'>[]): boolean {
  return shelf.some((p) => [...facetsOf(p)].some((f) => f === 'retinoid' || f === 'acid'));
}
