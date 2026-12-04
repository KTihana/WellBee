import type { NutrientKey } from '../../lib/foods/types.ts';
import { adjustOf, resolveOn, type DnaAdjust } from '../../lib/dna/resolve.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import type { Target } from './targets.ts';

/**
 * DNA-driven nutrition targets: maps each nutrient to its engine target (see lib/dna/resolve.ts for how a modifier is resolved).
 * Without a profile nothing changes.
 */
interface DnaMap { key: string; /** DNA unit -> food DB unit multiplier */ scale: number }

/** Nutrient (food DB key) -> engine target. Vitamin D: engine IU, food DB micrograms (1 microgram = 40 IU). */
export const DNA_NUTRIENT_TARGETS: Partial<Record<NutrientKey, DnaMap>> = {
  choline: { key: 'nutrition.targets.cholineMg', scale: 1 },
  folate: { key: 'nutrition.targets.folateDfeMcg', scale: 1 },
  b12: { key: 'nutrition.targets.b12Mcg', scale: 1 },
  vitA: { key: 'nutrition.targets.vitAMcgRae', scale: 1 },
  vitD: { key: 'nutrition.targets.vitDIu', scale: 1 / 40 },
  vitC: { key: 'nutrition.targets.vitCMg', scale: 1 },
  fibre: { key: 'nutrition.targets.fiberG', scale: 1 },
  ca: { key: 'nutrition.targets.calciumMg', scale: 1 },
  mg: { key: 'nutrition.targets.magnesiumMg', scale: 1 },
  zn: { key: 'nutrition.targets.zincMg', scale: 1 },
  se: { key: 'nutrition.targets.seleniumMcg', scale: 1 },
  na: { key: 'nutrition.targets.sodiumMgMax', scale: 1 }, // a cap (`max`): DNA can only lower it
};

/** Saturated fat: WHO cap (baseline bl.nutr.satfat, `set` 10 % of energy) plus the engine's modifier. */
export const SATFAT_KEY = 'nutrition.targets.satFatGMaxPct';
export const SATFAT_BASE_PCT = 10;
const KCAL_PER_G_FAT = 9;

export interface ResolvedNutritionTargets {
  targets: Partial<Record<NutrientKey, Target>>;
  dna: Partial<Record<NutrientKey, DnaAdjust>>;
}

export function applyDnaTargets(base: Partial<Record<NutrientKey, Target>>, profile: DnaProfile | null | undefined): ResolvedNutritionTargets {
  if (!profile) return { targets: base, dna: {} };
  const targets = { ...base };
  const dna: Partial<Record<NutrientKey, DnaAdjust>> = {};
  for (const [nutrient, m] of Object.entries(DNA_NUTRIENT_TARGETS) as [NutrientKey, DnaMap][]) {
    const b = base[nutrient];
    const nt = profile.targets[m.key];
    if (!b || !nt) continue;
    const a = adjustOf(profile, m.key, b.amount, m.scale);
    if (!a) continue;
    targets[nutrient] = { ...b, amount: a.amount };
    dna[nutrient] = a;
  }
  // saturated fat cap in grams, only when DNA moves the 10 % of energy cap
  const pct = adjustOf(profile, SATFAT_KEY, SATFAT_BASE_PCT);
  const kcal = base.kcal?.amount;
  if (pct && kcal) {
    const toG = (p: number) => Math.round((kcal * p) / 100 / KCAL_PER_G_FAT);
    targets.satFat = { amount: toG(pct.amount), kind: 'max', baselineId: 'bl.nutr.satfat' };
    dna.satFat = { ...pct, baseline: toG(SATFAT_BASE_PCT), amount: toG(pct.amount) };
  }
  return { targets, dna };
}
