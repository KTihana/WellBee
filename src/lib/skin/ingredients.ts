import type { SkinProduct, SkinProductType } from '../db/entities.ts';
import type { Pregnancy } from './plan.ts';

export type IngredientFlag = 'fragrance' | 'irritant' | 'pregnancy' | 'clash';
export interface Finding { flag: IngredientFlag; /** the ingredient as found in the list */ term: string; /** for a clash: the shelf product type it clashes with */ with?: SkinProductType }

const FRAGRANCE = ['parfum', 'fragrance', 'aroma', 'linalool', 'limonene', 'geraniol', 'citronellol', 'citral', 'eugenol', 'coumarin', 'hexyl cinnamal', 'benzyl salicylate', 'isoeugenol'];
const IRRITANT = ['alcohol denat', 'denatured alcohol', 'sd alcohol', 'menthol', 'peppermint', 'eucalyptus', 'lavender oil', 'lavandula', 'citrus', 'orange peel', 'lemon peel', 'sodium lauryl sulfate', 'sodium lauryl sulphate', 'essential oil'];
const RETINOID = ['retinol', 'retinal', 'retinaldehyde', 'retinyl', 'tretinoin', 'adapalene', 'tazarotene', 'retinoic'];
const PREGNANCY_ONLY = ['hydroquinone', 'salicylic acid', 'betaine salicylate'];
const ACID = ['glycolic acid', 'lactic acid', 'mandelic acid', 'salicylic acid', 'gluconolactone'];
const VITC = ['ascorbic acid', 'ascorbyl glucoside', 'ascorbyl'];

/** Split a pasted INCI list into ingredients (commas, semicolons, new lines, bullets). */
export const parseInci = (text: string): string[] => text.split(/[,;\n•]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);

const hit = (ings: string[], words: string[]) => ings.filter((i) => words.some((w) => i.toLowerCase().includes(w)));

/**
 * Check a pasted ingredient list: fragrance, ingredients that can irritate, ingredients to avoid while trying or pregnant (only when pregnancy mode is on;
 * docs/evidence-engine.md section 6), and clashes with what is on the shelf (retinoid with an acid or vitamin C, either way round).
 */
export function checkIngredients(text: string, ctx: { pregnancy: Pregnancy; shelf: readonly Pick<SkinProduct, 'type'>[] }): Finding[] {
  const ings = parseInci(text);
  const out: Finding[] = [];
  const add = (flag: IngredientFlag, list: string[], w?: SkinProductType) => { for (const term of list) if (!out.some((f) => f.flag === flag && f.term === term && f.with === w)) out.push({ flag, term, with: w }); };
  add('fragrance', hit(ings, FRAGRANCE));
  add('irritant', hit(ings, IRRITANT));
  if (ctx.pregnancy !== 'off') add('pregnancy', hit(ings, [...RETINOID, ...PREGNANCY_ONLY]));
  const has = (t: SkinProductType) => ctx.shelf.some((p) => p.type === t);
  const retinoid = hit(ings, RETINOID), acid = hit(ings, ACID), vitc = hit(ings, VITC);
  if (has('aha')) add('clash', retinoid, 'aha');
  if (has('vitc')) add('clash', retinoid, 'vitc');
  if (has('retinoid')) { add('clash', acid, 'retinoid'); add('clash', vitc, 'retinoid'); }
  return out;
}
