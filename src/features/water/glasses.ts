/** Glass maths for the Water card (pure, no UI). One glass = 250 ml; other amounts count proportionally. */
export const GLASS_ML = 250;

/** EFSA adequate intake for women: 2.0 L/day total water (docs/evidence/baseline.json, bl.nutr.water), about 80% of it from drinks. */
export const EFSA_TOTAL_WATER_ML = 2000;
export const DRINKS_SHARE = 0.8;
/** Smart default goal: 2.0 L x 80% = 1.6 L of drinks = 6.4 glasses, rounded up to 7 (1.75 L) so the goal always covers the reference. */
export const DEFAULT_GOAL_GLASSES = Math.ceil((EFSA_TOTAL_WATER_ML * DRINKS_SHARE) / GLASS_ML);
export const MIN_GOAL_GLASSES = 4;
export const MAX_GOAL_GLASSES = 16;

/** The goal in glasses: the user's own setting, or the EFSA-based default. */
export const goalGlasses = (setting?: number | null): number =>
  setting && setting >= MIN_GOAL_GLASSES ? Math.min(Math.round(setting), MAX_GOAL_GLASSES) : DEFAULT_GOAL_GLASSES;

/** Glasses drunk, to two decimals (1.5 = a glass and a half). */
export const glassCount = (ml: number): number => Math.round((Math.max(0, ml) / GLASS_ML) * 100) / 100;

/**
 * Fill of each glass slot, 0..1: full glasses first, then one partial glass for the remainder.
 * Shows at least the goal; above it, extra glasses keep appearing (no "over" state).
 */
export function glassFills(ml: number, goal: number): number[] {
  const g = Math.max(0, ml) / GLASS_ML;
  const slots = Math.max(goal, Math.ceil(g - 1e-9));
  return Array.from({ length: slots }, (_, i) => Math.min(1, Math.max(0, g - i)));
}

/** Litres for the label: 1.25, 2, 0.5 (no trailing zeros). */
export const litres = (ml: number): string => String(Math.round(ml / 10) / 100);

/**
 * Glasses the day should hold after tapping glass `n` (1-based). Tapping glass n sets the count to n;
 * when the day already holds exactly n glasses, tapping it steps back to n-1 (the highest filled glass).
 */
export function tapTargetGlasses(ml: number, n: number): number {
  return Math.max(0, n * GLASS_ML === Math.round(Math.max(0, ml)) ? n - 1 : n);
}

/** Ml to add (positive) or remove (negative) so the day holds exactly `glasses` glasses. */
export const mlToReach = (ml: number, glasses: number): number => Math.round(glasses * GLASS_ML - Math.max(0, ml));
