import foods from '../../data/foods/price-foods.json';
import type { RecipeIng } from './types.ts';

/** Food groups a whole-food plant-based plate is built from (our own wording of common healthy-plate groups). */
export type FoodGroup = 'beans' | 'berries' | 'fruit' | 'cruciferous' | 'greens' | 'veg' | 'flax' | 'nuts' | 'herbs' | 'grains';
export const GROUP_ORDER: FoodGroup[] = ['beans', 'berries', 'fruit', 'cruciferous', 'greens', 'veg', 'flax', 'nuts', 'herbs', 'grains'];

const CAT = new Map((foods as { id: string; cat: string }[]).map((f) => [f.id, f.cat]));
const set = (s: string) => new Set(s.split(' '));
const BERRIES = set('blueberries_fresh strawberries_fresh frozen_blueberries frozen_strawberries frozen_raspberries frozen_mixed_berries');
const FRUIT = set('banana apple orange mandarin lemon kiwi pear grapes avocado dates raisins prunes dried_apricots dried_figs');
const CRUC = set('broccoli cauliflower white_cabbage red_cabbage kale brussels_sprouts arugula frozen_broccoli frozen_cauliflower');
const GREENS = set('kale arugula lettuce spinach_fresh frozen_spinach chard');
const VEG = set('tomato cucumber bell_pepper carrot zucchini eggplant mushrooms onion garlic leek potato celery_root beetroot sweet_potato canned_tomatoes passata frozen_veg_mix frozen_peas');
const BEANS = set('tofu_natural tempeh hummus soy_chunks frozen_edamame');
const FLAX = set('flaxseed_whole flaxseed_ground');
const HERBS = set('parsley_fresh ginger_root');
const GRAINS = set('oats_rolled buckwheat barley brown_rice quinoa millet bulgur wholewheat_pasta wholegrain_bread rye_bread spelt_bread oat_bran wholewheat_flour popcorn_kernels couscous muesli_nosugar');
const NOT_HERB = set('salt_iodised');

/** Groups one price-foods ingredient belongs to (kale is both a cruciferous vegetable and a green). */
export function groupsOfId(id: string): FoodGroup[] {
  const out: FoodGroup[] = [];
  const cat = CAT.get(id);
  if (BERRIES.has(id)) out.push('berries');
  if (FRUIT.has(id)) out.push('fruit');
  if (CRUC.has(id)) out.push('cruciferous');
  if (GREENS.has(id)) out.push('greens');
  if (VEG.has(id)) out.push('veg');
  if (cat === 'legumes' || BEANS.has(id)) out.push('beans');
  if (FLAX.has(id)) out.push('flax');
  else if (cat === 'nuts_seeds') out.push('nuts');
  if (HERBS.has(id) || (cat === 'spices' && !NOT_HERB.has(id))) out.push('herbs');
  if (GRAINS.has(id)) out.push('grains');
  return out;
}

/** Groups a recipe covers, in plate order. Ingredients without a known price-foods id add nothing. */
export function groupsOf(ings: Pick<RecipeIng, 'priceId'>[]): FoodGroup[] {
  const have = new Set<FoodGroup>();
  for (const i of ings) if (i.priceId) for (const g of groupsOfId(i.priceId)) have.add(g);
  return GROUP_ORDER.filter((g) => have.has(g));
}

/** Not whole-food plant-based: added oil, salt, soy sauce, sweeteners, eggs, dairy. */
const NOT_WF = set('olive_oil_ev rapeseed_oil flaxseed_oil salt_iodised soy_sauce honey miso dark_choc_85 tomato_sauce_veg vegetable_stock sauerkraut olives capers');
export const isWholeFood = (ings: Pick<RecipeIng, 'priceId'>[]): boolean =>
  ings.length > 0 && ings.every((i) => !!i.priceId && !NOT_WF.has(i.priceId) && !['dairy', 'eggs', 'supplements', 'skincare'].includes(CAT.get(i.priceId) ?? ''));
