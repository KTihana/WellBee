import type { SupplementStackItem } from '../../lib/db/entities.ts';
import { NUTRIENT_UNITS, type NutrientKey } from '../../lib/foods/types.ts';
import type { dayTotals } from './diary.ts';

type SuppLike = Pick<SupplementStackItem, 'name' | 'dose' | 'doseUnit' | 'actives'>;

const RULES: { key: NutrientKey; re: RegExp; fallback: number }[] = [
  { key: 'ala', re: /omega|epa|dha|alg(ae|a|in)|fish\s*oil|riblje\s*ulje|lein[oö]l|flax/i, fallback: 1.0 },
  { key: 'vitD', re: /\bvit(amin)?\.?\s*d\d?\b|\bd3\b|k2d3|d3k2|cholecalciferol/i, fallback: 25 },
  { key: 'vitK', re: /\bvit(amin)?\.?\s*k\d?\b|\bk2\b|k2d3|d3k2|menaquinone/i, fallback: 75 },
  { key: 'b12', re: /\bb12\b|\bb-?12\b|cobalamin|kobalamin|b-?kompleks|b-?complex/i, fallback: 50 },
  { key: 'folate', re: /folat|folic|folna|b-?kompleks|b-?complex|methylfolate/i, fallback: 400 },
  { key: 'fe', re: /\biron\b|željez|zeljez|ferr(ous|ic|itin)/i, fallback: 14 },
  { key: 'mg', re: /magne[sz]i/i, fallback: 300 },
  { key: 'zn', re: /\bzin[ck]\b|\bcink\b/i, fallback: 15 },
  { key: 'ca', re: /calci|kalcij/i, fallback: 500 },
  { key: 'vitC', re: /\bvit(amin)?\.?\s*c\b|ascorb|askorb|\+\s*c\b/i, fallback: 500 },
  { key: 'se', re: /seleni|\bselen\b/i, fallback: 55 },
  { key: 'i', re: /iodin|\bjod\b|kelp/i, fallback: 150 },
  { key: 'vitA', re: /\bvit(amin)?\.?\s*a\b|beta.?carot|retinol|retinyl/i, fallback: 800 },
  { key: 'vitE', re: /\bvit(amin)?\.?\s*e\b|tocopher/i, fallback: 12 },
  { key: 'k', re: /potassi|kalij/i, fallback: 300 },
  { key: 'choline', re: /cholin|kolin/i, fallback: 250 },
];

function toTargetUnit(key: NutrientKey, dose: number, rawUnit: string, isCombo: boolean, fallback: number): number {
  if (isCombo || !(dose > 0)) return fallback;
  const u = rawUnit.trim().toLowerCase().replace('μ', 'µ').replace(/\s*(rae|re)\b/i, '').trim();
  const target = NUTRIENT_UNITS[key];
  // Pill/capsule/count units don't tell us the mg/ug strength, so use a sensible standard dose per unit
  if (!u || /^(caps?|capsules?|tabs?|tablets?|pills?|softgels?|gumm\w*|drops?|kapi|kapsul\w*|tablet\w*|sachets?|scoops?|pcs)$/i.test(u)) {
    return fallback * Math.min(dose, 4);
  }
  if (key === 'vitD' && (u === 'iu' || u === 'ij' || u === 'ie')) {
    return dose / 40; // 40 IU = 1 µg
  }
  if (key === 'vitA' && (u === 'iu' || u === 'ij' || u === 'ie')) {
    return dose * 0.3; // 1 IU retinol ≈ 0.3 µg RAE
  }
  if (key === 'vitE' && (u === 'iu' || u === 'ij' || u === 'ie')) {
    return dose * 0.67; // 1 IU d-alpha-tocopherol ≈ 0.67 mg
  }
  if (target === 'g') {
    if (u === 'g' || u === 'ml') return dose;
    if (u === 'mg') return dose / 1000;
    if (u === 'ug' || u === 'µg' || u === 'mcg') return dose / 1_000_000;
  }
  if (target === 'mg') {
    if (u === 'mg') return dose;
    if (u === 'g') return dose * 1000;
    if (u === 'ug' || u === 'µg' || u === 'mcg') return dose / 1000;
  }
  if (target === 'ug') {
    if (u === 'ug' || u === 'µg' || u === 'mcg') return dose;
    if (u === 'mg') return dose * 1000;
    if (u === 'g') return dose * 1_000_000;
  }
  return fallback;
}

/** Map a taken supplement item to its micronutrient contributions in Nutrition DB units. */
export function nutrientsFromSupplement(s: SuppLike): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  if (s.actives?.length) {
    for (const a of s.actives) {
      const hits = RULES.filter((r) => r.re.test(a.name || ''));
      for (const h of hits) {
        const val = toTargetUnit(h.key, a.amount, a.unit || '', hits.length > 1, h.fallback);
        if (val > 0) out[h.key] = (out[h.key] ?? 0) + val;
      }
    }
    if (Object.keys(out).length > 0) return out;
  }
  const name = s.name || '';
  const hits = RULES.filter((r) => r.re.test(name));
  if (!hits.length) return {};
  const isCombo = hits.length > 1;
  for (const h of hits) {
    const val = toTargetUnit(h.key, s.dose, s.doseUnit, isCombo, h.fallback);
    if (val > 0) out[h.key] = (out[h.key] ?? 0) + val;
  }
  return out;
}

const FAT_SOLUBLE_KEYS = new Set<NutrientKey>(['vitD', 'vitK', 'vitA', 'vitE', 'ala']);

/** Merge taken supplements for a day into food-log `dayTotals` so the Nutrients tracker reflects them live.
 *  When `options.fattyMeal` is explicitly `false`, fat-soluble nutrients reflect reduced fasted absorption (0.45×) until a fatty meal is logged (1.0×). */
export function mergeSupplementNutrients(
  base: ReturnType<typeof dayTotals>,
  takenSupps: readonly SuppLike[],
  options?: { fattyMeal?: boolean },
): ReturnType<typeof dayTotals> {
  if (!takenSupps.length) return base;
  const nextTotals = { ...base.totals };
  let changed = false;
  for (const s of takenSupps) {
    const contrib = nutrientsFromSupplement(s);
    for (const [k, v] of Object.entries(contrib) as [NutrientKey, number][]) {
      if (!(v > 0)) continue;
      const scale = options?.fattyMeal === false && FAT_SOLUBLE_KEYS.has(k) ? 0.45 : 1;
      nextTotals[k] = (nextTotals[k] ?? 0) + v * scale;
      changed = true;
    }
  }
  if (!changed) return base;
  return { ...base, totals: nextTotals };
}

/** Merge average daily nutrients from taken supplements over a date range `[from..to]` into `averageTotals`. */
export function mergeSupplementAverages(
  base: ReturnType<typeof dayTotals>,
  supps: readonly (SuppLike & { id: string })[],
  completions: readonly { itemId: string; date: string; status: string; deletedAt?: string }[],
  from: string,
  to: string,
): ReturnType<typeof dayTotals> {
  const byId = new Map(supps.map((s) => [s.id, s]));
  const inRange = completions.filter((c) => !c.deletedAt && c.status === 'done' && c.date >= from && c.date <= to && byId.has(c.itemId));
  if (!inRange.length) return base;
  const daysSet = new Set(inRange.map((c) => c.date));
  const denom = Math.max(daysSet.size, 1);
  const sums: Partial<Record<NutrientKey, number>> = {};
  for (const c of inRange) {
    const s = byId.get(c.itemId);
    if (!s) continue;
    const contrib = nutrientsFromSupplement(s);
    for (const [k, v] of Object.entries(contrib) as [NutrientKey, number][]) {
      if (v > 0) sums[k] = (sums[k] ?? 0) + v;
    }
  }
  const nextTotals = { ...base.totals };
  let changed = false;
  for (const [k, sum] of Object.entries(sums) as [NutrientKey, number][]) {
    if (!(sum > 0)) continue;
    nextTotals[k] = (nextTotals[k] ?? 0) + sum / denom;
    changed = true;
  }
  return changed ? { ...base, totals: nextTotals } : base;
}
