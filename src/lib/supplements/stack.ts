import type { SupplementStackItem } from '../db/entities.ts';

/** The three groups on the Supplements screen. */
export type Slot = 'morning' | 'food' | 'evening';
export const SLOTS: readonly Slot[] = ['morning', 'food', 'evening'];

type Timed = Pick<SupplementStackItem, 'timesOfDay' | 'withFood'>;
/** Evening (or bed) wins, then "with food", otherwise morning. */
export function slotOf(s: Timed): Slot {
  if ((s.timesOfDay ?? []).some((x) => x === 'evening' || x === 'bed')) return 'evening';
  return s.withFood ? 'food' : 'morning';
}
export function slotFields(slot: Slot): Timed {
  return slot === 'evening' ? { timesOfDay: ['evening'], withFood: false } : slot === 'food' ? { timesOfDay: ['noon'], withFood: true } : { timesOfDay: ['morning'], withFood: false };
}

/** Where a starter item comes from: only sources the app already holds (the printed wellness guide, see docs/reference-materials.md). */
export interface StarterItem { key: string; en: string; hr: string; dose: number; doseUnit: string; slot: Slot; /** pills per pack (price-foods.json) */ pack?: number; priceId?: string; /** powder: grams in one scoop */ scoopG?: number; form?: string; source: 'guide' }

/** The pre-filled stack: Tihana's guide lists vitamin D3 2000 IU, omega-3 1000 mg and magnesium glycinate 300 mg in the evening; D3+K2 is how the guide's D3 is sold. */
export const DEFAULT_STACK: readonly StarterItem[] = [
  { key: 'd3k2', en: 'Vitamin D3 + K2', hr: 'Vitamin D3 + K2', dose: 2000, doseUnit: 'IU', slot: 'food', pack: 30, source: 'guide' },
  { key: 'omega3', en: 'Omega-3', hr: 'Omega-3', dose: 1000, doseUnit: 'mg', slot: 'food', pack: 60, priceId: 'omega3_generic', source: 'guide' },
  { key: 'magnesium', en: 'Magnesium glycinate', hr: 'Magnezij glicinat', dose: 300, doseUnit: 'mg', slot: 'evening', pack: 60, priceId: 'magnesium_caps', source: 'guide' },
];
/** One-tap extras from the same guide (zinc 15 mg + vitamin C); a dose of 0 means "not given". */
export const GUIDE_EXTRAS: readonly StarterItem[] = [
  { key: 'zinc', en: 'Zinc', hr: 'Cink', dose: 15, doseUnit: 'mg', slot: 'food', pack: 60, priceId: 'zinc', source: 'guide' },
  // creatine monohydrate: a powder counted in grams (tub 300 g, 1 scoop = 5 g); the dose is 3-5 g a day, 5 g by default; no priceId (no price on file)
  { key: 'creatine', en: 'Creatine monohydrate', hr: 'Kreatin monohidrat', dose: 5, doseUnit: 'g', slot: 'food', pack: 300, scoopG: 5, form: 'powder', source: 'guide' },
  { key: 'vitc', en: 'Vitamin C', hr: 'Vitamin C', dose: 0, doseUnit: 'mg', slot: 'morning', pack: 60, priceId: 'vitamin_c', source: 'guide' },
];
export const starterId = (key: string) => `supp-${key}`;
const STARTER_IDS: ReadonlySet<string> = new Set(DEFAULT_STACK.map((g) => starterId(g.key)));

/**
 * Is this supplement one she has? Everything she added (own, from a recommendation, from the shopping list) has a random id and counts.
 * The guide items that older versions pre-filled (ids `supp-d3k2`, ...) count only after she added them (`ownedOn`) or gave them a stock count;
 * until then they are recommendations, not hers, and stay out of the timing groups and Today.
 */
export function isOwned(s: Pick<SupplementStackItem, 'id' | 'ownedOn' | 'inventoryItemId'> & { ranOutAt?: string }): boolean {
  if (s.ranOutAt) return false; // used up: off the stack and Today until bought again
  return !STARTER_IDS.has(s.id) || !!s.ownedOn || !!s.inventoryItemId;
}

/** "300 mg" -> { dose: 300, doseUnit: 'mg' }; "" -> dose 0 (not given); a bare number keeps the unit. */
export function parseDose(text: string, unit = 'mg'): { dose: number; doseUnit: string } {
  const m = text.trim().replace(',', '.').match(/^(\d*\.?\d+)\s*([^\d\s].*)?$/);
  return m ? { dose: Number(m[1]), doseUnit: (m[2] ?? unit).trim() || unit } : { dose: 0, doseUnit: unit };
}
export const doseText = (s: Pick<SupplementStackItem, 'dose' | 'doseUnit'>) => (s.dose > 0 ? `${s.dose} ${s.doseUnit}` : '');

/** Pregnancy mode: an item flagged unsafe is hidden; one nobody has marked safe gets a "check with your doctor" flag. Nothing is claimed either way. */
export function pregnancyView(s: Pick<SupplementStackItem, 'pregnancySafe'>, mode: 'off' | 'trying' | 'pregnant'): 'show' | 'flag' | 'hide' {
  if (mode === 'off') return 'show';
  if (s.pregnancySafe === false) return 'hide';
  return s.pregnancySafe === true ? 'show' : 'flag';
}

/** DNA "avoid / check first" slugs that apply to a stack item by name (iron, vitamin K / K2). */
const AVOID_BY_NAME: [RegExp, RegExp][] = [[/\biron\b|željezo|zeljezo/i, /^iron/], [/\bk2\b|vitamin k\b/i, /^vitamin_k/]];
export function dnaAvoidFor(name: string, avoid: { value: string }[]): string | null {
  for (const [nameRx, slugRx] of AVOID_BY_NAME) if (nameRx.test(name)) { const hit = avoid.find((a) => slugRx.test(a.value)); if (hit) return hit.value; }
  return null;
}

/** DNA "consider" slugs -> a one-tap suggestion. Only what the engine already says; the dose is left to the person. */
export const DNA_SUGGESTION: Record<string, { en: string; hr: string; priceId?: string; slot: Slot }> = {
  algal_oil_dha_epa: { en: 'Algae omega-3', hr: 'Algino omega-3', priceId: 'algae_omega3', slot: 'food' },
  algal_oil_dha_epa_consider: { en: 'Algae omega-3', hr: 'Algino omega-3', priceId: 'algae_omega3', slot: 'food' },
  methylfolate_if_labs_support: { en: 'Methylfolate', hr: 'Metilfolat', slot: 'morning' },
};

/** Does a guide item match what she typed? Either language, accents and case ignored ("creatine", "kreatin", "creatine monohydrate"). */
const flat = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const guideMatches = (g: Pick<StarterItem, 'en' | 'hr'>, q: string): boolean => { const t = flat(q.trim()); return !t || flat(`${g.en} ${g.hr}`).includes(t); };
