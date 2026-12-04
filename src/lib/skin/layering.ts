import type { SkinProduct, SkinProductType } from '../db/entities.ts';

/**
 * Skincare layering rules, pure: the order products go on, morning or evening, damp or dry skin, and which pairs are kept apart.
 * Every rule that is shown to the user names its sources in `RULE_SOURCES` (docs/evidence-engine.md format: a source plus a level).
 * Rules without a reliable source are NOT here: the fine order inside the serums (thin to thick, water before oil, eye cream, oil cleanser),
 * "wait about a minute" between layers, dry skin for acids and L-ascorbic acid, and damp skin for anything but humectants.
 */
export type When = 'am' | 'pm';
export type Use = 'am' | 'pm' | 'both';
export type Facet = 'retinoid' | 'acid' | 'vitc' | 'ha' | 'bpo';
export type SkinNote = 'damp' | 'dry';
export type RuleId = 'order' | 'amVitc' | 'amSpf' | 'pmRetinoid' | 'pmAcid' | 'dryRetinoid' | 'dampHydrator' | 'clashRetinoidAcid' | 'clashRetinoidBpo' | 'pregRetinoid' | 'pregAcid';
export type EvidenceLevel = 'moderate' | 'preliminary';
export interface RuleSource { label: string; url: string }
export interface Rule { level: EvidenceLevel; sources: readonly RuleSource[] }

const AAD_RETINOID = { label: 'AAD: retinoids', url: 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol' };
const AAD_PREG = { label: 'AAD: pregnancy', url: 'https://www.aad.org/public/everyday-care/skin-care-secrets/routine/pregnancy-skin-care' };
const AAD_EXFOLIATE = { label: 'AAD: exfoliating', url: 'https://www.aad.org/public/everyday-care/skin-care-secrets/routine/safely-exfoliate-at-home' };
const DERMNET_RETINOIDS = { label: 'DermNet: retinoids', url: 'https://dermnetnz.org/topics/topical-retinoids' };

export const RULE_SOURCES: Record<RuleId, Rule> = {
  order: { level: 'moderate', sources: [{ label: 'AAD: product order', url: 'https://www.aad.org/public/everyday-care/skin-care-basics/care/apply-skin-care-certain-order' }] },
  amVitc: { level: 'moderate', sources: [AAD_PREG, { label: 'Telang 2013', url: 'https://pubmed.ncbi.nlm.nih.gov/23741676/' }] },
  amSpf: { level: 'moderate', sources: [AAD_RETINOID, DERMNET_RETINOIDS] },
  pmRetinoid: { level: 'moderate', sources: [AAD_RETINOID, DERMNET_RETINOIDS] },
  pmAcid: { level: 'moderate', sources: [AAD_PREG, { label: 'FDA: AHAs and sun', url: 'https://www.fda.gov/cosmetics/cosmetic-ingredients/alpha-hydroxy-acids' }] },
  dryRetinoid: { level: 'moderate', sources: [AAD_RETINOID] },
  dampHydrator: { level: 'preliminary', sources: [{ label: 'AAD: dry skin tips', url: 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin' }] },
  clashRetinoidAcid: { level: 'moderate', sources: [AAD_EXFOLIATE] },
  clashRetinoidBpo: { level: 'moderate', sources: [AAD_EXFOLIATE, { label: 'Martin 1998', url: 'https://pubmed.ncbi.nlm.nih.gov/9990414/' }] },
  pregRetinoid: { level: 'moderate', sources: [AAD_PREG, DERMNET_RETINOIDS] },
  pregAcid: { level: 'moderate', sources: [AAD_PREG] },
};

/** Ingredient names behind each role (the same roles as data/products/ingredients.json: retinoid, aha + salicylic, vitc, ha, bpo). */
const TERMS: Record<Facet, readonly string[]> = {
  retinoid: ['retinol', 'retinal', 'retinaldehyde', 'retinoate', 'tretinoin', 'adapalene'],
  acid: ['glycolic acid', 'lactic acid', 'mandelic acid', 'salicylic acid', 'gluconolactone', 'lactobionic acid'],
  vitc: ['ascorbic acid', 'ascorbyl glucoside', 'ascorbyl palmitate', 'ascorbyl phosphate'],
  ha: ['hyaluronic acid', 'sodium hyaluronate', 'hyaluronate'],
  bpo: ['benzoyl peroxide'],
};
const norm = (s: string) => s.toLowerCase();

/** What a product contains that matters for layering: from its type and, when there is an ingredient list, from the INCI. */
export function facetsOf(p: Pick<SkinProduct, 'type' | 'info'>): Set<Facet> {
  const out = new Set<Facet>();
  if (p.type === 'retinoid') out.add('retinoid');
  if (p.type === 'aha') out.add('acid');
  if (p.type === 'vitc') out.add('vitc');
  const ings = (p.info?.ingredients ?? []).map(norm);
  for (const f of Object.keys(TERMS) as Facet[]) if (ings.some((i) => TERMS[f].some((t) => i.includes(t)))) out.add(f);
  // An exfoliating acid listed far down (a pH adjuster such as citric acid is not in TERMS) does not make a moisturiser an exfoliant.
  if (p.type !== 'aha' && p.type !== 'retinoid' && p.type !== 'other' && p.type !== 'toner') { out.delete('acid'); out.delete('retinoid'); out.delete('bpo'); }
  return out;
}

/** Layering rank, thin to thick (see RULE_SOURCES.order for what is sourced): cleanser, exfoliating acid, toner, hydrating serum, vitamin C, treatment serums, retinoid, moisturiser, oil, SPF. */
const TYPE_RANK: Record<SkinProductType, number> = { cleanser: 10, aha: 15, scrub: 14, toner: 20, vitc: 30, niacinamide: 35, other: 40, azelaic: 45, retinoid: 50, moisturiser: 70, oil: 80, spf: 90, makeup: 100, mask: 110 };
export function rankOf(p: Pick<SkinProduct, 'type' | 'info'>): number {
  if (p.type === 'other') { const f = facetsOf(p); if (f.has('ha') && !f.has('bpo')) return 28; }
  return TYPE_RANK[p.type];
}

/** Morning, evening or both when nothing is set: vitamin C and SPF in the morning; retinoids and exfoliating acids in the evening; the rest (hydrators, niacinamide, moisturiser) both. */
export function defaultUse(p: Pick<SkinProduct, 'type' | 'info'>): Use {
  const f = facetsOf(p);
  if (p.type === 'spf' || p.type === 'vitc' || p.type === 'makeup') return 'am';
  if (f.has('retinoid') || f.has('acid') || p.type === 'retinoid' || p.type === 'aha' || p.type === 'scrub' || p.type === 'azelaic') return 'pm';
  if (p.type === 'oil') return 'pm';
  if (p.type === 'other') return f.has('vitc') ? 'am' : f.has('ha') ? 'both' : 'pm';
  return 'both';
}

/** The one note for a step, only where it matters: retinoids on dry skin; humectants (hyaluronic acid, hydrating toner or essence) on damp skin. */
export function skinNote(p: Pick<SkinProduct, 'type' | 'info'>): { note: SkinNote; rule: RuleId } | null {
  const f = facetsOf(p);
  if (f.has('retinoid') && p.type !== 'cleanser') return { note: 'dry', rule: 'dryRetinoid' };
  const serum = p.type === 'other' || p.type === 'niacinamide';
  if (f.has('ha') && !f.has('acid') && serum) return { note: 'damp', rule: 'dampHydrator' };
  if (p.type === 'toner' && !f.has('acid')) return { note: 'damp', rule: 'dampHydrator' };
  return null;
}

/** Two products that must not be in one routine: the pairs that have a source. */
export type ClashPair = 'clashRetinoidAcid' | 'clashRetinoidBpo';
export function clashPairs(products: readonly Pick<SkinProduct, 'type' | 'info'>[]): ClashPair[] {
  const f = products.map(facetsOf);
  const any = (x: Facet) => f.some((s) => s.has(x));
  // the same product (a retinol + acid serum) is not a pair: it is a formulation choice
  const pair = (a: Facet, b: Facet) => f.some((s, i) => s.has(a) && f.some((o, j) => j !== i && o.has(b)));
  const out: ClashPair[] = [];
  if (pair('retinoid', 'acid')) out.push('clashRetinoidAcid');
  if (any('retinoid') && any('bpo') && pair('retinoid', 'bpo')) out.push('clashRetinoidBpo');
  return out;
}

/**
 * The clash a step carries when its partner is on the shelf but not in this routine (the nights plan keeps them apart): which pair, and what the partner is.
 * Used for the one short line on the step row; same-routine pairs are warned about by `clashPairs`.
 */
export function stepClash(p: Pick<SkinProduct, 'type' | 'info'>, shelf: readonly Pick<SkinProduct, 'type' | 'info'>[], routine: readonly Pick<SkinProduct, 'type' | 'info'>[]): { pair: ClashPair; other: 'retinoid' | 'acid' | 'bpo' } | null {
  const mine = facetsOf(p);
  const partnerOf = (f: Facet) => shelf.some((x) => x !== p && facetsOf(x).has(f)) && !routine.some((x) => x !== p && facetsOf(x).has(f));
  if (mine.has('acid') && partnerOf('retinoid')) return { pair: 'clashRetinoidAcid', other: 'retinoid' };
  if (mine.has('bpo') && partnerOf('retinoid')) return { pair: 'clashRetinoidBpo', other: 'retinoid' };
  if (mine.has('retinoid') && partnerOf('acid')) return { pair: 'clashRetinoidAcid', other: 'acid' };
  if (mine.has('retinoid') && partnerOf('bpo')) return { pair: 'clashRetinoidBpo', other: 'bpo' };
  return null;
}

/** Benzoyl peroxide goes on the nights the retinoid does not (the retinoid's own night keeps it out); acids and retinoids already follow the night plan. */
export const keptOffNight = (p: Pick<SkinProduct, 'type' | 'info'>, retinoidNight: boolean): boolean => retinoidNight && facetsOf(p).has('bpo');

/** Rules behind a routine, for its one "Why?" block: the ones that apply to this list of products and time of day. */
export function rulesFor(products: readonly Pick<SkinProduct, 'type' | 'info'>[], when: When): RuleId[] {
  const out: RuleId[] = ['order'];
  const f = products.map(facetsOf);
  const has = (x: Facet) => f.some((s) => s.has(x));
  if (when === 'am') { if (has('vitc')) out.push('amVitc'); if (products.some((p) => p.type === 'spf')) out.push('amSpf'); }
  if (when === 'pm') { if (has('retinoid')) out.push('pmRetinoid', 'dryRetinoid'); if (has('acid')) out.push('pmAcid'); }
  if (products.some((p) => skinNote(p)?.note === 'damp')) out.push('dampHydrator');
  return out;
}
