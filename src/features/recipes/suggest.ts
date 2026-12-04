/**
 * "For you" ranking of recipes (pure). Three honest signals, each with a short reason the user can open under "Why?":
 *  - gap: a nutrient she has been below this week (needs >= 3 logged days; never inferred from nothing) that a serving covers well;
 *  - phase: the food tip the Cycle screen already gives for her current phase (menstrual: iron, follicular/ovulatory: fibre);
 *  - DNA: a diet.prefer recommendation with strong or moderate evidence (src/lib/dna/recommend.ts) that a serving satisfies.
 * No signal, no suggestion: a recipe without a reason is never listed.
 */
import type { NutrientKey } from '../../lib/foods/types.ts';
import type { Phase } from '../../lib/cycle.ts';
import type { PerServing } from '../../lib/recipes/compute.ts';
import type { FoodGroup } from '../../lib/recipes/groups.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import type { DnaRec, Evidence } from '../../lib/dna/recommend.ts';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { fitsDiet, type Diet } from '../../lib/diet.ts';
import { dayTotals, shiftDay } from '../nutrition/diary.ts';

export type Targets = Partial<Record<NutrientKey, { amount: number; kind: 'min' | 'max' }>>;
export interface Gap { nutrient: NutrientKey; /** average per logged day as a share of the daily target (0.6 = 60 %) */ ratio: number }

export type Reason =
  | { kind: 'gap'; nutrient: NutrientKey; pct: number }
  | { kind: 'phase'; phase: Phase; nutrient: NutrientKey; pct: number }
  | { kind: 'dna'; slug: string; genes: string[]; evidence: Evidence };
export interface Suggested { recipe: RecipeView; score: number; reasons: Reason[] }

/** nutrients that can run short and have a "reach it" target (caps like sodium and saturated fat are never "gaps") */
const GAP_KEYS: NutrientKey[] = ['fe', 'fibre', 'ca', 'mg', 'zn', 'b12', 'folate', 'vitD', 'vitC', 'k', 'se', 'choline'];
const COVER = 0.2; // a serving must give at least 20 % of the daily target to count as "high in"
export const PHASE_NUTRIENT: Partial<Record<Phase, NutrientKey>> = { menstrual: 'fe', follicular: 'fibre', ovulatory: 'fibre' };

/**
 * Nutrients below `below` (default 75 %) of their target on average over the last 7 days, counting only days with food logged.
 * Fewer than 3 logged days: nothing (not enough to say). A nutrient no logged entry knew is skipped, never read as zero.
 */
export function weeklyGaps(entries: FoodLogEntry[], today: string, targets: Targets, below = 0.75): Gap[] {
  const days = new Map<string, FoodLogEntry[]>();
  for (let i = 0; i < 7; i++) days.set(shiftDay(today, -i), []);
  for (const e of entries) if (!e.deletedAt && days.has(e.date)) days.get(e.date)!.push(e);
  const logged = [...days.values()].filter((d) => d.length >= 2); // a day with a single entry is not a day of eating
  if (logged.length < 3) return [];
  const totals = logged.map((d) => dayTotals(d).totals);
  const out: Gap[] = [];
  for (const k of GAP_KEYS) {
    const t = targets[k];
    if (!t || t.kind !== 'min' || t.amount <= 0) continue;
    const known = totals.map((x) => x[k]).filter((v): v is number => v != null);
    if (known.length < 3) continue;
    const ratio = known.reduce((a, b) => a + b, 0) / known.length / t.amount;
    if (ratio < below) out.push({ nutrient: k, ratio });
  }
  return out.sort((a, b) => a.ratio - b.ratio).slice(0, 3);
}

/** diet.prefer slugs a recipe can satisfy, and how (nutrient share of the daily target, or a food group). Slugs not listed are ignored. */
const DNA_RULES: Record<string, { nutrient?: NutrientKey; pct?: number; group?: FoodGroup; protein?: number; fibre?: number }> = {
  folate_rich_legumes: { group: 'beans' },
  iron_rich_legumes_pumpkin_seeds_vitC_pairing: { nutrient: 'fe', pct: 0.2 },
  choline_vegetarian_sources: { nutrient: 'choline', pct: 0.15 },
  fibre_rich_whole_plant_foods: { nutrient: 'fibre', pct: 0.2 },
  fibre_oats_legumes_omega3_sources: { nutrient: 'fibre', pct: 0.2 },
  soluble_fibre_oats_legumes_psyllium: { nutrient: 'fibre', pct: 0.2 },
  high_protein_fibre_meals: { protein: 20, fibre: 6 },
  structured_meals_protein_fibre: { protein: 20, fibre: 6 },
  calcium_rich_plant_foods_tofu_kale_almonds_fortified: { nutrient: 'ca', pct: 0.2 },
  potassium_rich_vegetables_legumes: { nutrient: 'k', pct: 0.15 },
  vitamin_c_rich_fruit_veg: { nutrient: 'vitC', pct: 0.3 },
  low_gi_whole_grains_legumes: { group: 'beans' },
};
const share = (per: PerServing, k: NutrientKey, targets: Targets): number => { const t = targets[k]; const v = per.nutrients[k]; return t && v != null && t.amount > 0 ? v / t.amount : 0; };

export function suggest(recipes: RecipeView[], per: Map<string, PerServing>, ctx: { gaps: Gap[]; phase?: Phase; dna: DnaRec[]; targets: Targets; /** lacto / ovo / vegan: recipes with what she doesn't eat are left out; vegetarian never pushes or excludes dairy and eggs */ diet?: Diet }, limit = 12): Suggested[] {
  const out: Suggested[] = [];
  const phaseNutrient = ctx.phase ? PHASE_NUTRIENT[ctx.phase] : undefined;
  for (const r of recipes) {
    const p = per.get(r.id);
    if (!p || p.incomplete) continue; // never rank on partial data
    if (ctx.diet && !fitsDiet(ctx.diet, r.ingredients)) continue;
    const reasons: Reason[] = [];
    for (const g of ctx.gaps) { const s = share(p, g.nutrient, ctx.targets); if (s >= COVER) reasons.push({ kind: 'gap', nutrient: g.nutrient, pct: Math.round(s * 100) }); }
    if (ctx.phase && phaseNutrient && !reasons.some((x) => x.kind === 'gap' && x.nutrient === phaseNutrient)) {
      const s = share(p, phaseNutrient, ctx.targets);
      if (s >= COVER) reasons.push({ kind: 'phase', phase: ctx.phase, nutrient: phaseNutrient, pct: Math.round(s * 100) });
    }
    for (const rec of ctx.dna) {
      const rule = DNA_RULES[String(rec.value)];
      if (!rule || rec.target !== 'diet.prefer' || rec.evidence === 'preliminary') continue;
      const ok = rule.group ? !!r.groups?.includes(rule.group)
        : rule.nutrient ? share(p, rule.nutrient, ctx.targets) >= (rule.pct ?? COVER)
        : (p.protein >= (rule.protein ?? 0) && (p.nutrients.fibre ?? 0) >= (rule.fibre ?? 0));
      if (ok) reasons.push({ kind: 'dna', slug: String(rec.value), genes: [...new Set(rec.why.map((w) => w.gene))], evidence: rec.evidence });
    }
    if (!reasons.length) continue;
    const score = reasons.reduce((n, x) => n + (x.kind === 'gap' ? 2 : x.kind === 'dna' ? 1.5 : 1), 0);
    out.push({ recipe: r, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score || b.reasons.length - a.reasons.length || a.recipe.name.localeCompare(b.recipe.name)).slice(0, limit);
}

/** DNA diet.prefer recommendations (strong or moderate) that point at one nutrient: the "Your DNA" note for a nutrient gap. */
export function dnaForNutrient(recs: DnaRec[], nutrient: NutrientKey): DnaRec[] {
  return recs.filter((r) => r.target === 'diet.prefer' && r.evidence !== 'preliminary' && DNA_RULES[String(r.value)]?.nutrient === nutrient);
}
