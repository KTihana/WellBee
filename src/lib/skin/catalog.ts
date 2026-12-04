import type { SkinNight, SkinProduct, SkinProductType } from '../db/entities.ts';
import { defaultUse, type Use } from './layering.ts';

/** Skincare product types, in the order the chips show. */
export const PRODUCT_TYPES: readonly SkinProductType[] = ['cleanser', 'moisturiser', 'spf', 'retinoid', 'aha', 'scrub', 'azelaic', 'vitc', 'niacinamide', 'toner', 'oil', 'makeup', 'mask', 'other'];
export type { Use };

interface TypeInfo { use: Use; /** period after opening, months */ pao: number; /** night letter when the type is an active night */ night?: Exclude<SkinNight, 'C'>; /** strong = retinoid or exfoliating acid */ strong: boolean }
export const TYPE_INFO: Record<SkinProductType, TypeInfo> = {
  cleanser: { use: 'both', pao: 12, strong: false },
  moisturiser: { use: 'both', pao: 12, strong: false },
  spf: { use: 'am', pao: 12, strong: false },
  retinoid: { use: 'pm', pao: 12, night: 'R', strong: true },
  aha: { use: 'pm', pao: 12, night: 'G', strong: true },
  /** a physical exfoliant: on the exfoliating (G) night when no AHA/BHA is on the shelf, so one evening in the week or two, never the same evening as a retinoid or an acid */
  scrub: { use: 'pm', pao: 12, night: 'G', strong: false },
  azelaic: { use: 'pm', pao: 12, night: 'A', strong: false },
  vitc: { use: 'am', pao: 6, strong: false },
  niacinamide: { use: 'both', pao: 12, strong: false },
  toner: { use: 'both', pao: 12, strong: false },
  oil: { use: 'pm', pao: 12, strong: false },
  /** makeup sits on the shelf and goes in the morning routine only when she adds it; it is never an active and never suggested automatically */
  makeup: { use: 'am', pao: 6, strong: false },
  /** a face mask is an occasional treat: it is never in the routine or the plan */
  mask: { use: 'pm', pao: 12, strong: false },
  other: { use: 'pm', pao: 12, strong: false },
};
export const PAO_CHOICES = [3, 6, 12, 18, 24] as const;

/** Morning, evening or both: what she set, else from the type and the ingredients (layering.ts). */
export const useOf = (p: Pick<SkinProduct, 'type' | 'use' | 'info'>): Use => p.use ?? defaultUse(p);
export const paoOf = (p: Pick<SkinProduct, 'type' | 'paoMonths'>): number => p.paoMonths ?? TYPE_INFO[p.type].pao;
export const isStrong = (p: Pick<SkinProduct, 'type'>): boolean => TYPE_INFO[p.type].strong;

/** The night letters and the product type each active night needs. */
export const NIGHT_TYPE: Record<Exclude<SkinNight, 'C'>, SkinProductType> = { R: 'retinoid', A: 'azelaic', G: 'aha' };
/** The active night a product type belongs to (retinoid R, azelaic A, exfoliating acid or facial scrub G); undefined for the rest. */
export const nightOfType = (type: SkinProductType): Exclude<SkinNight, 'C'> | undefined => (type === 'scrub' ? 'G' : (Object.keys(NIGHT_TYPE) as Exclude<SkinNight, 'C'>[]).find((n) => NIGHT_TYPE[n] === type));
export const NIGHTS: readonly SkinNight[] = ['R', 'A', 'G', 'C'];

/** A good first guess of the type from the name ("Retinol 0.5% serum" -> retinoid), so adding a product is one field. */
export function guessType(name: string): SkinProductType {
  const n = name.toLowerCase().replace(/^essence\s+(?=\S)/, ''); // the brand "essence" is not the Korean essence (toner)
  const has = (...w: string[]) => w.some((x) => n.includes(x));
  if (has('mascara', 'maskara', 'foundation', 'concealer', 'lipstick', 'lip gloss', 'lipgloss', 'eyeliner', 'eyeshadow', 'eye shadow', 'blush', 'bronzer', 'highlighter', 'eyebrow', 'brow pencil', 'brow gel', 'setting spray', 'fixing spray', 'puder', 'ruž', 'sjenilo', 'korektor', 'skin tint')) return 'makeup'; // makeup first: a foundation with SPF is still makeup
  if (has('face mask', 'sheet mask', 'clay mask', 'mask', 'maska', 'maske', 'pflegemaske')) return 'mask';
  if (has('retinol', 'retinal', 'retinoid', 'tretinoin', 'adapalene', 'bakuchiol')) return 'retinoid';
  if (has('glycolic', 'lactic', 'mandelic', 'salicylic', 'aha', 'bha', 'glikol', 'salicil')) return 'aha';
  if (has('scrub', 'piling', 'peeling')) return 'scrub'; // a physical scrub; an acid peel is named by its acid above
  if (has('peel', 'exfoliat')) return 'aha';
  if (has('azelaic', 'azelain')) return 'azelaic';
  if (has('vitamin c', 'vit c', 'ascorbic', 'vitamin-c', 'vitamin ci')) return 'vitc';
  if (has('niacinamide', 'niacinamid')) return 'niacinamide';
  if (has('toner', 'tonik', 'essence')) return 'toner';
  if (has(' oil', 'ulje', 'squalane', 'rosehip')) return 'oil';
  if (has('spf', 'sunscreen', 'sun cream', 'sunblock', 'sun block', 'suncream', 'zaštita od sunca', 'krema za sunčanje')) return 'spf';
  if (has('cleanser', 'cleansing', 'face wash', 'wash', 'micellar', 'gel za čišćenje', 'cistac', 'čistač')) return 'cleanser';
  if (has('moistur', 'cream', 'lotion', 'hidrat', 'krema', 'ceramide', 'barrier')) return 'moisturiser';
  return 'other';
}

/** Shelf order = routine order: cleanser, toner, treatments, moisturiser, face oil, SPF, then the rest. */
const SHELF_ORDER: readonly string[] = ['cleanser', 'toner', 'scrub', 'aha', 'retinoid', 'azelaic', 'vitc', 'niacinamide', 'moisturiser', 'oil', 'spf', 'makeup', 'mask', 'other'];
export function byRoutineOrder<T extends { type: string; name: string }>(list: readonly T[]): T[] {
  const rank = (t: string) => { const i = SHELF_ORDER.indexOf(t); return i < 0 ? SHELF_ORDER.length : i; };
  return [...list].sort((a, b) => rank(a.type) - rank(b.type) || a.name.localeCompare(b.name));
}
