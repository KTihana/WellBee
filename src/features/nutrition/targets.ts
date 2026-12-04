import type { NutrientKey } from '../../lib/foods/types.ts';
import { CUSTOM_BAND, HIGH_PROTEIN_CARB_PCT, HIGH_PROTEIN_G_PER_KG, HIGH_PROTEIN_PCT, LOW_CARB_FAT_PCT, LOW_CARB_PCT, readMacroPref, type MacroPreset } from './macroPreset.ts';

/**
 * Daily targets for a woman, from the evidence engine baseline (docs/evidence/baseline.json, EFSA DRVs; a test checks
 * the numbers below against that file). Anything without a sourced value is left out: the UI then shows the amount
 * without a target. Nothing here is invented.
 */
export interface Target { amount: number; /** 'min' = reach it, 'max' = stay under it */ kind: 'min' | 'max'; baselineId: string }

const MJ_TO_KCAL = 238.83;
/** EFSA average requirement, women, MJ/day at PAL 1.6 (moderately active), by age band (bl.nutr.energy). */
const ENERGY_MJ_PAL16 = { '18-29': 9.0, '30-39': 8.7, '40-49': 8.6 } as const;
/** Baseline profile age (baseline.json meta.profile.age) used until her age is known. */
export const BASELINE_AGE = 29;

/** Fixed micronutrient/fibre targets (baseline ids): amounts in the food DB's units (g, mg, ug). */
export const FIXED_TARGETS: Partial<Record<NutrientKey, Target>> = {
  fibre: { amount: 25, kind: 'min', baselineId: 'bl.nutr.fibre' },
  na: { amount: 2000, kind: 'max', baselineId: 'bl.nutr.sodium' },
  k: { amount: 3500, kind: 'min', baselineId: 'bl.nutr.potassium' },
  ca: { amount: 950, kind: 'min', baselineId: 'bl.nutr.calcium' },
  fe: { amount: 16, kind: 'min', baselineId: 'bl.nutr.iron' },
  zn: { amount: 11, kind: 'min', baselineId: 'bl.nutr.zinc' },
  mg: { amount: 300, kind: 'min', baselineId: 'bl.nutr.magnesium' },
  se: { amount: 70, kind: 'min', baselineId: 'bl.nutr.selenium' },
  b12: { amount: 4, kind: 'min', baselineId: 'bl.nutr.b12' },
  folate: { amount: 330, kind: 'min', baselineId: 'bl.nutr.folate' },
  vitD: { amount: 15, kind: 'min', baselineId: 'bl.nutr.vitD' },
  vitC: { amount: 95, kind: 'min', baselineId: 'bl.nutr.vitC' },
  vitA: { amount: 650, kind: 'min', baselineId: 'bl.nutr.vitA' },
  vitE: { amount: 11, kind: 'min', baselineId: 'bl.nutr.vitE' },
  vitK: { amount: 70, kind: 'min', baselineId: 'bl.nutr.vitK' },
  choline: { amount: 400, kind: 'min', baselineId: 'bl.nutr.choline' },
};
export const PROTEIN_G_PER_KG = 0.83; // bl.nutr.protein (PRI)

/** `kcal` = her own daily calorie goal (Nutrition > Daily calories) plus any workout allowance; without it the automatic EFSA figure is used. */
/**
 * The automatic calorie suggestion. With her height, weight and age: Mifflin-St Jeor (1990) resting energy for women,
 * 10 x kg + 6.25 x cm - 5 x age - 161, times a light activity factor (1.375, the bottom of "light"): workouts are added on top, half of their
 * estimated burn, so the factor must not already assume exercise. Goal: fat loss takes off about 15 % (never below her resting energy or 1,200),
 * other goals keep it (a strength goal alone does not ask for a surplus). Without height or weight: the EFSA average for her age.
 */
export const ACTIVITY_FACTOR = 1.375;
export const FAT_LOSS_FACTOR = 0.85;
export const KCAL_FLOOR = 1200;
export interface SuggestInput { ageYears?: number; weightKg?: number; heightCm?: number; goals?: readonly string[] }
export interface Suggestion { kcal: number; basis: 'body' | 'age'; ageYears: number; weightKg?: number; heightCm?: number; bmr?: number; maintain?: number; adjust: 'lose' | 'keep' }
const to10 = (n: number) => Math.round(n / 10) * 10;
export function suggestKcal({ ageYears, weightKg, heightCm, goals = [] }: SuggestInput = {}): Suggestion {
  const age = ageYears && ageYears > 0 ? ageYears : BASELINE_AGE;
  if (!(weightKg && weightKg > 0 && heightCm && heightCm > 0)) return { kcal: energyTargetKcal(age), basis: 'age', ageYears: age, weightKg, heightCm, adjust: 'keep' };
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  const maintain = bmr * ACTIVITY_FACTOR;
  const lose = goals.includes('fatLoss');
  const raw = lose ? Math.max(maintain * FAT_LOSS_FACTOR, bmr, KCAL_FLOOR) : maintain;
  return { kcal: Math.min(4500, Math.max(1000, to10(raw))), basis: 'body', ageYears: age, weightKg, heightCm, bmr: Math.round(bmr), maintain: to10(maintain), adjust: lose ? 'lose' : 'keep' };
}

export interface TargetInput { ageYears?: number; weightKg?: number; kcal?: number }

export function energyTargetKcal(ageYears = BASELINE_AGE): number {
  const band = ageYears < 30 ? '18-29' : ageYears < 40 ? '30-39' : '40-49';
  return Math.round(ENERGY_MJ_PAL16[band] * MJ_TO_KCAL);
}

/** Targets that can be sourced for her. Protein needs her weight (g per kg): without it there is no protein target. */
export function dailyTargets({ ageYears, weightKg, kcal }: TargetInput = {}): Partial<Record<NutrientKey, Target>> {
  const out: Partial<Record<NutrientKey, Target>> = { ...FIXED_TARGETS };
  out.kcal = { amount: kcal ?? energyTargetKcal(ageYears), kind: 'min', baselineId: 'bl.nutr.energy' };
  if (weightKg && weightKg > 0) out.protein = { amount: Math.round(PROTEIN_G_PER_KG * weightKg), kind: 'min', baselineId: 'bl.nutr.protein' };
  return out;
}

/** EFSA Reference Intake ranges, % of energy, adults (baseline.json bl.nutr.carb 45-60, bl.nutr.fat 20-35; a test checks them). */
export const CARB_PCT_RANGE = { min: 45, max: 60, baselineId: 'bl.nutr.carb' } as const;
export const FAT_PCT_RANGE = { min: 20, max: 35, baselineId: 'bl.nutr.fat' } as const;
export const MACRO_SOURCE = 'EFSA dietary reference values: protein PRI 0.83 g/kg body weight/day; carbohydrate 45-60 % and fat 20-35 % of energy (Reference Intakes); energy from the EFSA average requirement.';

/**
 * Protein range, g per kg: low end = EFSA PRI 0.83 (bl.nutr.protein); top = 1.6, the engine's safe ceiling for a raised aim
 * (docs/evidence-engine.md: protein 1.2-1.6 g/kg when strength-training; EFSA 2012 sets no upper limit).
 */
export const PROTEIN_G_PER_KG_RANGE = { min: PROTEIN_G_PER_KG, max: 1.6 } as const;
/**
 * Used only when no body weight is known anywhere: 15-25 % of energy (4 kcal/g). Product decision inside the 10-35 % protein
 * range of the US/Canada DRIs (NASEM 2005); EFSA gives no % of energy range for protein. Needs dietitian review like the other product decisions.
 */
export const PROTEIN_KCAL_PCT_RANGE = { min: 15, max: 25 } as const;

export interface GramRange { min: number; max: number }
export type ProteinBasis = 'weight' | 'energy';
export interface ProteinTarget extends GramRange { basis: ProteinBasis; /** the one number the bar fills to: the middle of a raised range; absent = the low end */ target?: number }

/** Fat loss / strength: protein 1.2-1.6 g/kg (ISSN position stand 2017, Jager et al.; Helms et al. 2014 for a deficit), aimed at the middle. Not in pregnancy. */
export const GOAL_PROTEIN_G_PER_KG = { min: 1.2, max: 1.6 } as const;
export const proteinGoalApplies = (goals?: readonly string[], pregnant?: boolean): boolean => !pregnant && !!goals && (goals.includes('fatLoss') || goals.includes('strength'));

/** Latest known body weight: the newest weigh-in (Fitness > Progress body log) wins over the profile weight (setup). */
export function resolveWeightKg(bodyPoints: { date: string; kg: number }[], profileKg?: number | null): number | undefined {
  let latest: { date: string; kg: number } | undefined;
  for (const p of bodyPoints) if (p.kg > 0 && (!latest || p.date >= latest.date)) latest = p;
  if (latest) return latest.kg;
  return profileKg && profileKg > 0 ? profileKg : undefined;
}

/** Protein range in grams: g/kg x weight when a weight is known, otherwise a share of the calorie target. Never an "above": there is no upper limit. */
export function proteinTarget({ ageYears, weightKg, kcal: kcalIn }: TargetInput = {}): ProteinTarget {
  if (weightKg && weightKg > 0) return { min: Math.round(PROTEIN_G_PER_KG_RANGE.min * weightKg), max: Math.round(PROTEIN_G_PER_KG_RANGE.max * weightKg), basis: 'weight' };
  const kcal = kcalIn ?? energyTargetKcal(ageYears);
  return { min: Math.round((kcal * PROTEIN_KCAL_PCT_RANGE.min) / 100 / 4), max: Math.round((kcal * PROTEIN_KCAL_PCT_RANGE.max) / 100 / 4), basis: 'energy' };
}

export interface MacroTargets {
  /** The protein goal (the low end of the range: EFSA PRI 0.83 g/kg, higher with a preset); null until her weight is known (ask for it at that moment). */
  proteinG: number | null;
  /** Always present: weight-based when a weight is known, else from the calorie target. */
  protein: ProteinTarget;
  carbsG: GramRange;
  fatG: GramRange;
  kcal: number;
  source: string;
  /** The preset in force (Balanced unless she chose another in Daily calories > More > Macros). */
  preset: MacroPreset;
  /** Custom protein was below the EFSA PRI (0.83 g/kg) and was raised to it. */
  proteinRaised?: boolean;
}

/** Input of macroTargets: `macroPref` is the stored pref (null/undefined = Balanced). */
export interface MacroInput extends TargetInput { macroPref?: unknown; goals?: readonly string[]; pregnant?: boolean }

/**
 * Daily macro targets. Balanced (default): protein 0.83-1.6 g/kg x weight (or 15-25 % of energy without a weight); carbs and fat as gram ranges from EFSA % of energy
 * (4 and 9 kcal/g), rounded to 5 g. Other presets: see macroPreset.ts. Protein never goes under 0.83 g/kg when the weight is known.
 */
export function macroTargets({ ageYears, weightKg, kcal: kcalIn, macroPref, goals, pregnant }: MacroInput = {}): MacroTargets {
  const kcal = kcalIn ?? energyTargetKcal(ageYears);
  const pref = readMacroPref(macroPref);
  const r5 = (n: number) => Math.round(n / 5) * 5;
  const range = (p: { min: number; max: number }, kcalPerG: number): GramRange => ({ min: r5((kcal * p.min) / 100 / kcalPerG), max: r5((kcal * p.max) / 100 / kcalPerG) });
  const kg = weightKg && weightKg > 0 ? weightKg : 0;
  const floor = kg ? Math.round(PROTEIN_G_PER_KG * kg) : 0;
  const base = proteinTarget({ ageYears, weightKg, kcal });
  let protein: ProteinTarget = base, carbsG = range(CARB_PCT_RANGE, 4), fatG = range(FAT_PCT_RANGE, 9);
  let raised = false;
  if (kg && pref.preset === 'balanced' && proteinGoalApplies(goals, pregnant)) {
    const lo = Math.round(GOAL_PROTEIN_G_PER_KG.min * kg), hi = Math.round(GOAL_PROTEIN_G_PER_KG.max * kg);
    protein = { min: lo, max: hi, target: Math.round((lo + hi) / 2), basis: 'weight' };
  }
  if (pref.preset === 'higherProtein') {
    let min = Math.round((kcal * HIGH_PROTEIN_PCT.min) / 100 / 4);
    const max0 = Math.round((kcal * HIGH_PROTEIN_PCT.max) / 100 / 4);
    if (kg) min = Math.max(min, Math.round(HIGH_PROTEIN_G_PER_KG * kg));
    protein = { min, max: Math.max(max0, min), basis: kg ? 'weight' : 'energy' };
    carbsG = range(HIGH_PROTEIN_CARB_PCT, 4);
  } else if (pref.preset === 'lowerCarb') {
    carbsG = range(LOW_CARB_PCT, 4); fatG = range(LOW_CARB_FAT_PCT, 9);
  } else if (pref.preset === 'custom') {
    const { mode, p = 0, c = 0, f = 0 } = pref;
    const g = mode === 'pct' ? { p: (kcal * p) / 100 / 4, c: (kcal * c) / 100 / 4, f: (kcal * f) / 100 / 9 } : { p, c, f };
    const band = (v: number): GramRange => ({ min: Math.round(v * (1 - CUSTOM_BAND)), max: Math.round(v * (1 + CUSTOM_BAND)) });
    protein = { ...band(g.p), basis: kg ? 'weight' : 'energy' };
    if (kg && protein.min < floor) { raised = true; protein = { ...protein, min: floor, max: Math.max(protein.max, floor) }; }
    carbsG = band(g.c); fatG = band(g.f);
  }
  return {
    proteinG: kg ? protein.target ?? protein.min : null, protein, carbsG, fatG, kcal, source: MACRO_SOURCE, preset: pref.preset, ...(raised ? { proteinRaised: true } : {}),
  };
}
