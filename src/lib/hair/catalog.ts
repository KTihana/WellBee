import type { HairKind, HairProduct, HairProductType, HairType } from '../db/hair-entities.ts';

/** Hair product types, in the order the chips show. */
export const HAIR_TYPES: readonly HairProductType[] = ['shampoo', 'conditioner', 'mask', 'leaveIn', 'oil', 'scalp', 'heat', 'styling', 'dry'];
/** Period after opening (months) per type. */
export const PAO: Record<HairProductType, number> = { shampoo: 18, conditioner: 18, mask: 12, leaveIn: 12, oil: 12, scalp: 6, heat: 12, styling: 12, dry: 24 };
export const PAO_CHOICES = [3, 6, 12, 18, 24] as const;
export const paoOf = (p: Pick<HairProduct, 'type' | 'paoMonths'>): number => p.paoMonths ?? PAO[p.type];

/** A good first guess of the type from the name ("Argan oil" -> oil), so adding a product is one field. */
export function guessHairType(name: string): HairProductType {
  const n = name.toLowerCase();
  const has = (...w: string[]) => w.some((x) => n.includes(x));
  if (has('dry shampoo', 'suhi šampon', 'suhi sampon')) return 'dry';
  if (has('heat protect', 'thermal', 'zaštita od topline', 'zastita od topline', 'toplinsk')) return 'heat';
  if (has('conditioner', 'regenerator', 'balzam', 'balsam')) return has('leave-in', 'leave in') ? 'leaveIn' : 'conditioner';
  if (has('leave-in', 'leave in', 'detangl', 'bez ispiranja')) return 'leaveIn';
  if (has('mask', 'maska', 'masque', 'treatment')) return 'mask';
  if (has('scalp', 'tonic', 'tonik', 'vlasišt', 'vlasist', 'hair growth', 'rast kose', 'serum')) return 'scalp';
  if (has('shampoo', 'šampon', 'sampon')) return 'shampoo';
  if (has('oil', 'ulje', 'argan', 'castor', 'jojoba', 'coconut', 'kokos')) return 'oil';
  if (has('gel', 'mousse', 'pjena', 'spray', 'wax', 'vosak', 'pomade', 'cream', 'krema', 'styling', 'lak ', 'hairspray', 'curl')) return 'styling';
  return 'shampoo';
}

export const HAIR_KINDS: readonly HairKind[] = ['wash', 'light'];
export const HAIR_BODY: readonly HairType[] = ['straight', 'wavy', 'curly', 'coily'];
/** How often to wash, by hair type, when she has not set it herself. */
export const EVERY_BY_TYPE: Record<HairType, number> = { straight: 2, wavy: 3, curly: 4, coily: 7 };
export const DEFAULT_EVERY = 3;
export const MIN_EVERY = 1;
export const MAX_EVERY = 14;
