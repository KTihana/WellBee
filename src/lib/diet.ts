/** How the user eats. 'vegetarian' (the default) = no meat or fish, nothing assumed about dairy or eggs either way. */
export type Diet = 'vegetarian' | 'lacto-ovo' | 'lacto' | 'ovo' | 'vegan' | 'pescatarian' | 'omnivore';
/** Picker order: Vegetarian first. */
export const DIETS: Diet[] = ['vegetarian', 'lacto-ovo', 'lacto', 'ovo', 'vegan', 'pescatarian', 'omnivore'];
export const DEFAULT_DIET: Diet = 'vegetarian';

export interface DietRules {
  /** meat and fish (the barcode "may not be vegetarian" check, gelatin, rennet, carmine) */
  noMeat: boolean;
  noDairy: boolean;
  noEggs: boolean;
  /** only vegan: honey and other animal products */
  noHoney: boolean;
}

export function dietRules(diet: Diet | string | undefined): DietRules {
  switch (diet) {
    case 'lacto': return { noMeat: true, noDairy: false, noEggs: true, noHoney: false };
    case 'ovo': return { noMeat: true, noDairy: true, noEggs: false, noHoney: false };
    case 'vegan': return { noMeat: true, noDairy: true, noEggs: true, noHoney: true };
    case 'pescatarian': return { noMeat: true, noDairy: false, noEggs: false, noHoney: false };
    case 'omnivore': return { noMeat: false, noDairy: false, noEggs: false, noHoney: false };
    default: return { noMeat: true, noDairy: false, noEggs: false, noHoney: false }; // vegetarian, lacto-ovo: nothing excluded beyond meat
  }
}

/**
 * The diet to use for a stored profile. The old app saved a fixed 'lacto-ovo' for everybody (never a choice), so a stored
 * 'lacto-ovo' without `dietChosen` reads as the default 'vegetarian'. Reading instead of rewriting means no schema bump: an
 * older device that sends 'lacto-ovo' back can never flip the diet, because it carries no `dietChosen`.
 */
export function dietOf(p: { diet?: string; dietChosen?: boolean } | null | undefined): Diet {
  const d = p?.diet;
  if (!d || (d === 'lacto-ovo' && !p?.dietChosen)) return DEFAULT_DIET;
  return (DIETS as string[]).includes(d) ? (d as Diet) : DEFAULT_DIET;
}

const norm = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
const PLANT = /(soy|soja|soj|oat|zob|almond|badem|rice|riz|coconut|kokos|nut|cashew)\w*\s*(milk|drink|mlijek|jogurt|yogurt|yoghurt|butter|cream)|(milk|drink|mlijek)\w*\s*(soy|oat|almond|rice|coconut)|peanut butter|kikiriki maslac|cocoa butter|shea butter/;
const DAIRY = /\b(milk|cheese|yogurt|yoghurt|kefir|butter|cream|skyr|quark|feta|mozzarella|ricotta|parmesan|whey|casein|mlijek\w*|sir|sira|sirev\w*|jogurt\w*|maslac\w*|vrhnje|vrhnja|sirutk\w*)/;
const EGG = /\b(eggs?|jaje|jaja|jaj\w*|mayonnaise|majoneza)\b/;
const HONEY = /\b(honey|med|meda|gelatin\w*|zelatin\w*)\b/;

/** What an ingredient or item name (and the food-database category, when known) is, for diet checks. */
export function animalKinds(name: string, category?: string | null): { dairy: boolean; egg: boolean; honey: boolean } {
  const n = norm(name);
  const dairy = (category === 'dairy' || DAIRY.test(n)) && !PLANT.test(n);
  return { dairy, egg: category === 'egg' || category === 'eggs' || EGG.test(n), honey: HONEY.test(n) };
}

/** true = the name breaks this diet (dairy for ovo/vegan, eggs for lacto/vegan, honey for vegan). Vegetarian and lacto-ovo never exclude either. */
export function breaksDiet(diet: Diet, name: string, category?: string | null, vegan?: boolean | null): boolean {
  const r = dietRules(diet);
  const k = animalKinds(name, category);
  return (r.noDairy && k.dairy) || (r.noEggs && k.egg) || (r.noHoney && (k.honey || vegan === false));
}

/** Whether every ingredient fits the diet. */
export const fitsDiet = (diet: Diet, ings: { name: string; category?: string | null; vegan?: boolean | null }[]): boolean =>
  !ings.some((i) => breaksDiet(diet, i.name, i.category, i.vegan));
