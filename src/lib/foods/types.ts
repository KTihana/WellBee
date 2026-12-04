/** Food database types. Missing nutrient values are `null` (never 0): the UI shows "unknown". */

/** Column order of the compact JSON (`src/data/foods/*.json`, `n` arrays). Keep in sync with scripts/foods/nutrients.mjs (a test checks it). */
export const NUTRIENT_KEYS = [
  'kcal', 'protein', 'carbs', 'fibre', 'sugars', 'fat', 'satFat', 'ala', 'na', 'k', 'ca', 'fe', 'zn', 'mg',
  'i', 'se', 'b12', 'folate', 'vitD', 'vitC', 'vitA', 'vitE', 'vitK', 'choline', 'caffeine', 'alcohol',
] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

/** Units per 100 g: kcal, g (protein carbs fibre sugars fat satFat ala alcohol), mg (na k ca fe zn mg vitC vitE choline caffeine), ug (i se b12 folate vitD vitA[RAE] vitK). */
export const NUTRIENT_UNITS: Record<NutrientKey, 'kcal' | 'g' | 'mg' | 'ug'> = {
  kcal: 'kcal', protein: 'g', carbs: 'g', fibre: 'g', sugars: 'g', fat: 'g', satFat: 'g', ala: 'g', na: 'mg', k: 'mg', ca: 'mg', fe: 'mg', zn: 'mg', mg: 'mg',
  i: 'ug', se: 'ug', b12: 'ug', folate: 'ug', vitD: 'ug', vitC: 'mg', vitA: 'ug', vitE: 'mg', vitK: 'ug', choline: 'mg', caffeine: 'mg', alcohol: 'g',
};

/** Nutrients per 100 g; `null` = unknown. */
export type Nutrients = Record<NutrientKey, number | null>;

export type FoodSource = 'usda-foundation' | 'usda-sr' | 'off';
/** curated = hand-written (price list); machine = machine translation (glossary rules or reviewed mapping, scripts/foods/hr-names.json); off = Open Food Facts product_name_hr. */
export type NameHrSource = 'curated' | 'machine' | 'off';
export type FoodCategory =
  | 'fruit' | 'vegetable' | 'legume' | 'nuts_seeds' | 'grain' | 'cereal' | 'baked' | 'dairy' | 'egg' | 'fat_oil' | 'sweets' | 'snacks'
  | 'beverage' | 'spice' | 'sauce_soup' | 'meal' | 'other';
/** How Not to Die "Daily Dozen" food groups (exercise excluded). */
export type DailyDozenKey = 'beans' | 'berries' | 'fruits' | 'cruciferous' | 'greens' | 'vegetables' | 'flax' | 'nuts' | 'turmeric' | 'herbs_spices' | 'grains' | 'beverages';
export type HouseholdUnit = 'cup' | 'tbsp' | 'tsp' | 'slice' | 'piece' | 'serving' | 'oz' | 'other';
/** Absorption hints for iron/zinc/calcium advice (all foods are vegetarian, so iron is non-heme). */
export type AbsorbTag = 'nonheme-iron' | 'vitc-enhancer' | 'phytate' | 'polyphenol-inhibitor' | 'oxalate' | 'inhibits-iron-zinc' | 'calcium-rich';

export interface Portion {
  /** English label as published, e.g. "1 cup, chopped". The UI localises `unit`. */
  label: string;
  unit: HouseholdUnit;
  qty: number;
  grams: number;
}

export interface Food {
  id: string;
  source: FoodSource;
  en: string;
  hr: string | null;
  nameHrSource: NameHrSource | null;
  category: FoodCategory;
  barcode: string | null;
  /** Default portions (a 100 g portion is always implicit). */
  portions: Portion[];
  nutrients: Nutrients;
  /** true = fine for vegetarians (dairy and eggs allowed); null = unclear (e.g. Open Food Facts "maybe"). */
  vegetarian: boolean | null;
  /** null = unknown (composition not visible in the name). */
  vegan: boolean | null;
  dailyDozen: DailyDozenKey | null;
  /** Key for the 30-plants-a-week counter (e.g. "apple"); null for mixed/processed foods. */
  plantSpecies: string | null;
  /** Glycemic index only where published for this food (see FoodIndex.giSource); else null. */
  gi: number | null;
  /** Where the GI comes from (test food, country, year, n); null whenever gi is null. */
  giSource: string | null;
  /** Glycemic load per 100 g (gi x available carbs / 100); null whenever gi is null. */
  glPer100g: number | null;
  absorb: AbsorbTag[];
  /** Id in src/data/foods/price-foods.json when a price estimate exists. */
  priceId: string | null;
  /** e.g. 'rennet-unknown'. */
  tags: string[];
}

export interface FoodIndex {
  version: number;
  builtAt: string;
  nutrients: { key: NutrientKey; unit: string }[];
  chunks: { usda: number; off: number };
  giSource: string;
  /** price-foods.json id -> food id (null for supplements, skincare and foods without a USDA match). */
  priceMap: Record<string, string | null>;
}

export interface FoodHit { food: Food; score: number }

export interface FoodAmount { foodId: string; grams: number }
export interface NutrientTotals {
  /** Sum over foods whose value is known. */
  totals: Nutrients;
  /** For each nutrient: how many foods lacked a value (the UI shows "incomplete" instead of treating them as 0). */
  unknownCount: Record<NutrientKey, number>;
  /** Total grams of the foods that were found. */
  grams: number;
  /** Food ids that are not in the database. */
  missing: string[];
}
