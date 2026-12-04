import type { Diet } from '../../lib/diet.ts';
import type { DnaAdjust } from '../../lib/dna/resolve.ts';
import type { NutrientKey } from '../../lib/foods/types.ts';
import type { Target } from './targets.ts';

/**
 * Vegetarian nutrient focus. The diet is read from the existing profile (no switch is added here). Plant iron and zinc are absorbed less, B12 and omega-3 need care,
 * calcium comes from dairy or fortified foods. Targets:
 * iron stays at the 16 mg women's figure already in the baseline (NIH asks vegetarians for 1.8 times the usual; a test pins the number we use),
 * zinc +50 % (IOM 2001, up to 50 % more for people who eat little animal food), omega-3 ALA 1.1 g (NIH adequate intake, women), B12 4 ug and calcium 950 mg as in the baseline.
 */
export const VEG_FOCUS: readonly NutrientKey[] = ['fe', 'b12', 'zn', 'ala', 'ca'];
export const ZINC_VEG_FACTOR = 1.5;
export const ALA_AI_G = 1.1;

/** True for the diets without meat and fish where this focus applies (not vegan-only: a vegan has the same needs, so vegan counts too; fish eaters and omnivores do not). */
export const isVegetarian = (diet: Diet | undefined): boolean => diet === 'vegetarian' || diet === 'lacto-ovo' || diet === 'lacto' || diet === 'ovo' || diet === 'vegan';

/** Vegetarian targets on top of the base ones; a DNA-resolved target (`dna[k]`) is left as it is. */
export function applyVegTargets(base: Partial<Record<NutrientKey, Target>>, dna: Partial<Record<NutrientKey, DnaAdjust>>, diet: Diet | undefined): Partial<Record<NutrientKey, Target>> {
  if (!isVegetarian(diet)) return base;
  const out = { ...base };
  const zn = base.zn;
  if (zn && !dna.zn) out.zn = { ...zn, amount: Math.round(zn.amount * ZINC_VEG_FACTOR * 2) / 2 };
  out.ala = { amount: ALA_AI_G, kind: 'min', baselineId: 'veg.ala' };
  return out;
}

/** Order for the nutrient list: the vegetarian focus first (in a fixed order), then everything else as it was. */
export function focusOrder(list: NutrientKey[], veg: boolean): { focus: NutrientKey[]; rest: NutrientKey[] } {
  if (!veg) return { focus: [], rest: list };
  const focus = VEG_FOCUS.filter((k) => list.includes(k) || k === 'ala');
  return { focus: [...focus], rest: list.filter((k) => !focus.includes(k)) };
}
