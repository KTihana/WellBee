import type { NutrientMap } from '../db/entities.ts';
import { NUTRIENT_KEYS, type NutrientKey } from '../foods/types.ts';

const CANONICAL_SET = new Set<string>(NUTRIENT_KEYS);

const ALIAS_MAP: Record<string, NutrientKey> = {
  calories: 'kcal',
  energy: 'kcal',
  fiber: 'fibre',
  saturatedfat: 'satFat',
  saturated_fat: 'satFat',
  sugar: 'sugars',
  omega3: 'ala',
  sodium: 'na',
  salt: 'na',
  potassium: 'k',
  calcium: 'ca',
  iron: 'fe',
  zinc: 'zn',
  magnesium: 'mg',
  iodine: 'i',
  selenium: 'se',
  vitaminb12: 'b12',
  vitamin_b12: 'b12',
  vitb12: 'b12',
  folicacid: 'folate',
  folic_acid: 'folate',
  vitaminb9: 'folate',
  b9: 'folate',
  vitamind: 'vitD',
  vitamin_d: 'vitD',
  vitc: 'vitC',
  vitaminc: 'vitC',
  vitamin_c: 'vitC',
  vitamina: 'vitA',
  vitamin_a: 'vitA',
  vitamine: 'vitE',
  vitamin_e: 'vitE',
  vitamink: 'vitK',
  vitamin_k: 'vitK',
};

const TRACE_KEYS = new Set<NutrientKey>(['b12', 'fe', 'zn', 'se', 'i', 'vitD', 'vitE', 'vitK']);

/** Parse a positive finite number (handles comma decimals). */
function parsePosNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null;
  if (typeof v === 'string' && v.trim()) {
    const n = Number(v.trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  return null;
}

/** Map any raw key name (e.g. "iron", "vitamin_b12", "fe") to WellBee's canonical NutrientKey. */
export function canonicalNutrientKey(rawKey: string): NutrientKey | null {
  const trimmed = rawKey.trim();
  if (CANONICAL_SET.has(trimmed)) return trimmed as NutrientKey;
  const lower = trimmed.toLowerCase().replace(/[\s-]+/g, '');
  if (CANONICAL_SET.has(lower)) return lower as NutrientKey;
  return ALIAS_MAP[lower] ?? ALIAS_MAP[trimmed.toLowerCase()] ?? null;
}

/**
 * Normalize an arbitrary AI-extracted nutrient dictionary (and optional flat fields)
 * into WellBee's canonical `NutrientMap` (`fe`, `ca`, `zn`, `b12`, `vitD`, etc.).
 */
export function normalizeNutrientMap(...sources: Array<Record<string, unknown> | undefined | null>): NutrientMap {
  const out: NutrientMap = {};
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    for (const [rawKey, rawVal] of Object.entries(src)) {
      const key = canonicalNutrientKey(rawKey);
      if (!key) continue;
      const n = parsePosNum(rawVal);
      if (n == null) continue;
      if (key === 'kcal') {
        out[key] = Math.round(n);
      } else if (n > 0) {
        const factor = TRACE_KEYS.has(key) ? 100 : 10;
        out[key] = Math.round(n * factor) / factor;
      }
    }
  }
  return out;
}
