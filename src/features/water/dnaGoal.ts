import type { DnaAdjust } from '../../lib/dna/resolve.ts';
import { adjustOf } from '../../lib/dna/resolve.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import { DRINKS_SHARE, EFSA_TOTAL_WATER_ML, GLASS_ML, MAX_GOAL_GLASSES, MIN_GOAL_GLASSES } from './glasses.ts';

/** Engine target for total daily water (ml), resolved on the EFSA 2.0 L reference. */
export const WATER_TARGET = 'nutrition.targets.waterMl';

export interface DnaWaterGoal { glasses: number; adjust: DnaAdjust }

/**
 * The DNA-driven default goal: the engine's total-water target (EFSA 2.0 L plus the DNA modifier), 80 % of it from drinks,
 * rounded up to whole 250 ml glasses like the plain default. null when DNA does not change it (the usual default then applies).
 */
export function dnaWaterGoal(profile: DnaProfile | null | undefined): DnaWaterGoal | null {
  const adjust = adjustOf(profile, WATER_TARGET, EFSA_TOTAL_WATER_ML);
  if (!adjust) return null;
  const glasses = Math.ceil((adjust.amount * DRINKS_SHARE) / GLASS_ML);
  return { glasses: Math.min(MAX_GOAL_GLASSES, Math.max(MIN_GOAL_GLASSES, glasses)), adjust };
}
