/** Units and densities for turning recipe amounts into grams (metric and US kitchen units). Approximate by design: a cup of oats is not a cup of flour. */

const MASS_G: Record<string, number> = { g: 1, gr: 1, gram: 1, grams: 1, grama: 1, kg: 1000, kilogram: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6 };
const VOLUME_ML: Record<string, number> = {
  ml: 1, l: 1000, liter: 1000, litre: 1000, dl: 100, cl: 10,
  tsp: 5, teaspoon: 5, teaspoons: 5, 'žličica': 5, 'žličice': 5, zlicica: 5,
  tbsp: 15, tablespoon: 15, tablespoons: 15, 'žlica': 15, 'žlice': 15, zlica: 15, zlice: 15,
  cup: 240, cups: 240, 'šalica': 240, 'šalice': 240, salica: 240, floz: 30, 'fl oz': 30,
};
/** Things counted in a pack ("1 (15 oz) can"): the size comes from the bracket. */
export const PACK_UNITS = new Set(['can', 'cans', 'tin', 'tins', 'jar', 'jars', 'package', 'packages', 'pkg', 'carton', 'konzerva', 'konzerve', 'staklenka']);
const SMALL_G: Record<string, number> = { clove: 4, cloves: 4, 'režanj': 4, 'režnja': 4, pinch: 0.4, dash: 0.6, prstohvat: 0.4 };

export const isMass = (u: string) => u in MASS_G;
export const isVolume = (u: string) => u in VOLUME_ML;
/** Units the parser recognises (anything else after a number is part of the name: "2 eggs"). */
export const KNOWN_UNITS = new Set([...Object.keys(MASS_G), ...Object.keys(VOLUME_ML), ...PACK_UNITS, ...Object.keys(SMALL_G)]);

const norm = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');

/** g per ml by what the food is (name first, then food-database category). Dry staples are loose, liquids are 1. */
const DENSITY: [RegExp, number][] = [
  [/ground flax|flaxseed meal|linseed/, 0.47],
  [/flour|oat bran|bran/, 0.53],
  [/rolled oats|oats|oatmeal|zobene|pahuljic/, 0.38],
  [/cooked|kuhan/, 0.65],
  [/oil|ulje|ulja/, 0.92],
  [/honey|syrup|med\b|molasses/, 1.4],
  [/peanut butter|nut butter|tahini|hummus|humus|paste|butter|maslac/, 1.0],
  [/\bsalt\b|\bsol\b/, 1.2],
  [/sugar|secer/, 0.85],
  [/cinnamon|cumin|turmeric|kurkuma|paprika|pepper|papar|oregano|curry|spice|powder|ginger|dumbir|yeast|nutritional/, 0.45],
  [/flax|chia|sesame|hemp|sunflower|pumpkin|seeds?|sjemenk|sezam/, 0.65],
  [/nuts?|walnut|almond|cashew|pecan|hazelnut|pistachio|orah|badem/, 0.5],
  [/raisin|dates|dried|prunes|figs|grozdic|datulj/, 0.65],
  [/blueberr|strawberr|raspberr|berries|bobic|borovnic|jagod|malin/, 0.6],
  [/kale|rocket|arugula|rikola|rikula|lettuce|cabbage|kupus|greens|spinach|spinat|chard|parsley|persin|cilantro|coriander|basil|mint|dill|herbs?/, 0.3],
  [/lentil|lec|bean|grah|chickpea|slanutak|pea\b|peas|grasak|rice|riza|quinoa|barley|jecam|buckwheat|heljda|millet|bulgur|couscous|pasta|tjestenina/, 0.8],
  [/milk|water|juice|vinegar|ocat|broth|stock|sauce|umak|drink|mlijek|voda|sok\b|tomato|rajcic/, 1.0],
];
export function density(name: string, category?: string | null): number {
  const n = norm(name);
  for (const [re, d] of DENSITY) if (re.test(n)) return d;
  if (category === 'spice') return 0.45;
  if (category === 'beverage' || category === 'sauce_soup') return 1.0;
  if (category === 'nuts_seeds') return 0.55;
  if (category === 'grain' || category === 'cereal' || category === 'legume') return 0.8;
  return 0.5; // chopped vegetables and fruit
}

export interface GramsCtx { name: string; category?: string | null; /** from a bracket: "(15 oz)" */ hint?: { amount?: number; unit: string } }

/** Grams for an amount in a unit, using the food's density for cups and spoons. null when the unit is a plain count or unknown (then the screen uses the food's piece weight). */
export function gramsFrom(amount: number | undefined, unit: string | undefined, ctx: GramsCtx): number | null {
  if (!amount || !unit) return null;
  const u = unit.toLowerCase();
  if (PACK_UNITS.has(u)) { const h = ctx.hint; if (!h?.amount) return null; const per = gramsFrom(h.amount, h.unit.toLowerCase(), { name: ctx.name, category: ctx.category }); return per == null ? null : Math.round(amount * per); }
  if (u in SMALL_G) return Math.round(amount * SMALL_G[u]! * 10) / 10;
  if (u in MASS_G) return Math.round(amount * MASS_G[u]!);
  if (u in VOLUME_ML) return Math.round(amount * VOLUME_ML[u]! * density(ctx.name, ctx.category));
  return null;
}
