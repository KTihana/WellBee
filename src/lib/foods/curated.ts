import type { AbsorbTag, Food, HouseholdUnit, Nutrients, Portion } from './types.ts';
import { NUTRIENT_KEYS } from './types.ts';

const nullNutrients = (): Nutrients => {
  const n = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) n[k] = null;
  return n;
};

const makeFood = (
  id: string,
  en: string,
  hr: string,
  category: Food['category'],
  nutrients: Partial<Nutrients>,
  portions: [string, HouseholdUnit, number, number][],
  vegan: boolean,
  absorb: AbsorbTag[] = [],
  plantSpecies: string | null = null,
): Food => ({
  id,
  source: 'usda-sr',
  en,
  hr,
  nameHrSource: 'curated',
  category,
  barcode: null,
  portions: portions.map(([label, unit, qty, grams]): Portion => ({ label, unit, qty, grams })),
  nutrients: { ...nullNutrients(), ...nutrients },
  vegetarian: true,
  vegan,
  dailyDozen: null,
  plantSpecies,
  gi: null,
  giSource: null,
  glPer100g: null,
  absorb,
  priceId: null,
  tags: [],
});

/**
 * Curated everyday vegetarian comfort foods: breaded cheese, fries, sweet potato fries,
 * croquettes, pizza, grilled cheese, burek, veggie burger.
 * These appear directly in search and the food picker with clean names and realistic portions.
 */
export const CURATED_COMFORT_FOODS: Food[] = [
  // Fried cheese (breaded) / Pohani sir (~320 kcal / 100 g, ~400 kcal per 125 g portion)
  makeFood(
    'c-fried-cheese',
    'Fried cheese (breaded)',
    'Pohani sir',
    'dairy',
    {
      kcal: 320, protein: 15.5, carbs: 21, fibre: 1.2, sugars: 1.5, fat: 19, satFat: 8.5,
      na: 680, ca: 380, fe: 1.2, zn: 2.1, mg: 25, b12: 1.1, vitA: 180, se: 18, folate: 25,
      vitD: 0.3, vitC: 0, vitE: 1.5, vitK: 4.5, choline: 30, caffeine: 0, alcohol: 0,
    },
    [
      ['1 portion', 'serving', 1, 125],
      ['1 piece', 'piece', 1, 100],
      ['2 pieces', 'piece', 2, 200],
      ['1 serving', 'serving', 1, 150],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
  ),

  // French fries / Pomfrit (289 kcal / 100 g; small/medium/large portions)
  makeFood(
    'c-french-fries',
    'French fries',
    'Pomfrit',
    'vegetable',
    {
      kcal: 289, protein: 3.5, carbs: 37.2, fibre: 3.9, sugars: 0.3, fat: 14, satFat: 2.5,
      na: 357, k: 545, fe: 0.9, zn: 0.5, mg: 29, vitC: 15, vitE: 1.1, vitK: 12, ala: 0.8,
      ca: 17, se: 1, b12: 0, folate: 36, vitD: 0, vitA: 0, choline: 25, caffeine: 0, alcohol: 0,
    },
    [
      ['Small', 'serving', 1, 80],
      ['Medium', 'serving', 1, 125],
      ['Large', 'serving', 1, 165],
      ['1 portion', 'serving', 1, 125],
    ],
    true,
    ['nonheme-iron'],
    'potato',
  ),

  // Sweet potato fries / Pomfrit od batata (195 kcal / 100 g)
  makeFood(
    'c-sweet-potato-fries',
    'Sweet potato fries',
    'Pomfrit od batata (pečeni batat)',
    'vegetable',
    {
      kcal: 195, protein: 2.2, carbs: 32.5, fibre: 4.5, sugars: 9.5, fat: 6.8, satFat: 1.1,
      na: 260, k: 420, ca: 40, fe: 0.8, zn: 0.4, mg: 26, vitA: 450, vitC: 8.5, vitE: 1.8,
      vitK: 5.2, ala: 0.4, se: 0.5, b12: 0, folate: 20, vitD: 0, choline: 18, caffeine: 0, alcohol: 0,
    },
    [
      ['Small', 'serving', 1, 80],
      ['Medium', 'serving', 1, 120],
      ['Large', 'serving', 1, 160],
      ['1 portion', 'serving', 1, 150],
    ],
    true,
    ['nonheme-iron'],
    'sweet-potato',
  ),

  // Potato croquettes / Kroketi od krumpira (215 kcal / 100 g)
  makeFood(
    'c-potato-croquettes',
    'Potato croquettes',
    'Kroketi od krumpira',
    'vegetable',
    {
      kcal: 215, protein: 3.5, carbs: 26, fibre: 2.4, sugars: 1.2, fat: 10.5, satFat: 1.8,
      na: 380, k: 340, ca: 20, fe: 0.8, zn: 0.5, mg: 22, vitC: 6, vitA: 10, vitE: 1,
      vitK: 8, se: 2, b12: 0.1, folate: 22, vitD: 0, choline: 16, caffeine: 0, alcohol: 0,
    },
    [
      ['1 piece', 'piece', 1, 30],
      ['4 pieces', 'piece', 4, 120],
      ['1 portion', 'serving', 1, 150],
    ],
    true,
    ['nonheme-iron'],
    'potato',
  ),

  // Cheese pizza (Margherita) / Pizza sa sirom (Margherita) (268 kcal / 100 g)
  makeFood(
    'c-cheese-pizza',
    'Cheese pizza (Margherita)',
    'Pizza sa sirom (Margherita)',
    'meal',
    {
      kcal: 268, protein: 10.4, carbs: 29, fibre: 2.2, sugars: 3.6, fat: 12.3, satFat: 4.3,
      na: 447, k: 152, ca: 179, fe: 2.3, zn: 1.3, mg: 23, vitC: 1.2, vitA: 66, vitE: 1,
      vitK: 6.6, ala: 0.2, se: 21.5, b12: 0.8, folate: 38, vitD: 0, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 slice', 'slice', 1, 100],
      ['2 slices', 'slice', 2, 200],
      ['1 small pizza', 'serving', 1, 250],
      ['1 regular pizza', 'serving', 1, 350],
    ],
    false,
    ['nonheme-iron', 'calcium-rich'],
  ),

  // Grilled cheese sandwich / Tost sa sirom (340 kcal / 100 g)
  makeFood(
    'c-grilled-cheese',
    'Grilled cheese sandwich',
    'Tost sa sirom (topli sendvič)',
    'meal',
    {
      kcal: 340, protein: 13, carbs: 32.5, fibre: 2.1, sugars: 2.8, fat: 17.5, satFat: 8.8,
      na: 720, k: 160, ca: 330, fe: 1.8, zn: 1.6, mg: 24, vitC: 0.2, vitA: 160, vitE: 0.8,
      vitK: 5.5, ala: 0.3, se: 19, b12: 0.9, folate: 42, vitD: 0.2, choline: 22, caffeine: 0, alcohol: 0,
    },
    [
      ['1 sandwich', 'serving', 1, 120],
      ['1 toastie', 'piece', 1, 100],
      ['1 portion', 'serving', 1, 150],
    ],
    false,
    ['nonheme-iron', 'calcium-rich'],
  ),

  // Cheese burek (pastry) / Burek sa sirom (290 kcal / 100 g)
  makeFood(
    'c-cheese-burek',
    'Cheese burek (pastry)',
    'Burek sa sirom',
    'meal',
    {
      kcal: 290, protein: 10.5, carbs: 28, fibre: 1.6, sugars: 1.8, fat: 15, satFat: 7.2,
      na: 580, k: 140, ca: 160, fe: 1.5, zn: 1.2, mg: 20, vitC: 0.1, vitA: 95, vitE: 0.6,
      vitK: 4.2, ala: 0.2, se: 16, b12: 0.7, folate: 35, vitD: 0.1, choline: 18, caffeine: 0, alcohol: 0,
    },
    [
      ['1 piece', 'piece', 1, 150],
      ['1 serving', 'serving', 1, 200],
      ['1 small burek', 'piece', 1, 120],
    ],
    false,
    ['nonheme-iron', 'calcium-rich'],
  ),

  // Veggie burger / Veggie burger (210 kcal / 100 g)
  makeFood(
    'c-veggie-burger',
    'Veggie burger',
    'Veggie burger (biljni burger)',
    'meal',
    {
      kcal: 210, protein: 13.5, carbs: 22, fibre: 4.5, sugars: 2.5, fat: 7.8, satFat: 1.2,
      na: 460, k: 320, ca: 80, fe: 2.2, zn: 1.1, mg: 48, vitC: 3.5, vitA: 20, vitE: 1.4,
      vitK: 12, ala: 0.4, se: 18, b12: 0.8, folate: 65, vitD: 0, choline: 28, caffeine: 0, alcohol: 0,
    },
    [
      ['1 burger in bun', 'piece', 1, 200],
      ['1 patty', 'piece', 1, 90],
      ['1 serving', 'serving', 1, 150],
    ],
    true,
    ['nonheme-iron'],
  ),

  // ---------- Vindija (Vindi) 0.2 L Juices (Little juices / Sokić sa slamkom) ----------
  makeFood(
    'c-vindi-orange',
    'Vindija Vindi Orange juice (0.2 L)',
    'Vindija Vindi Naranča sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 44, protein: 0.7, carbs: 10.2, fibre: 0.2, sugars: 9.8, fat: 0.1, satFat: 0,
      na: 3, k: 180, ca: 11, fe: 0.2, zn: 0.1, mg: 10, vitC: 32, folate: 20,
      vitA: 10, vitE: 0.2, vitK: 0.1, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 5, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    ['vitc-enhancer'],
    'orange',
  ),

  makeFood(
    'c-vindi-apple',
    'Vindija Vindi Apple juice (0.2 L)',
    'Vindija Vindi Jabuka sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 45, protein: 0.2, carbs: 10.8, fibre: 0.2, sugars: 10.2, fat: 0.1, satFat: 0,
      na: 2, k: 105, ca: 6, fe: 0.1, zn: 0.1, mg: 5, vitC: 12, folate: 3,
      vitA: 2, vitE: 0.1, vitK: 0.1, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 3, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    [],
    'apple',
  ),

  makeFood(
    'c-vindi-strawberry',
    'Vindija Vindi Strawberry juice (0.2 L)',
    'Vindija Vindi Jagoda sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 48, protein: 0.3, carbs: 11.5, fibre: 0.3, sugars: 11.0, fat: 0.1, satFat: 0,
      na: 4, k: 120, ca: 8, fe: 0.2, zn: 0.1, mg: 6, vitC: 15, folate: 5,
      vitA: 4, vitE: 0.2, vitK: 0.1, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    ['vitc-enhancer'],
    'strawberry',
  ),

  makeFood(
    'c-vindi-peach',
    'Vindija Vindi Peach juice (0.2 L)',
    'Vindija Vindi Breskva sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 47, protein: 0.4, carbs: 11.2, fibre: 0.4, sugars: 10.6, fat: 0.1, satFat: 0,
      na: 3, k: 130, ca: 7, fe: 0.2, zn: 0.1, mg: 6, vitC: 12, folate: 4,
      vitA: 18, vitE: 0.3, vitK: 0.2, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    [],
    'peach',
  ),

  makeFood(
    'c-vindi-apricot',
    'Vindija Vindi Apricot juice (0.2 L)',
    'Vindija Vindi Marelica sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 48, protein: 0.4, carbs: 11.5, fibre: 0.4, sugars: 11.0, fat: 0.1, satFat: 0,
      na: 3, k: 135, ca: 8, fe: 0.2, zn: 0.1, mg: 7, vitC: 10, vitA: 60, folate: 4,
      vitE: 0.3, vitK: 0.2, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    [],
    'apricot',
  ),

  makeFood(
    'c-vindi-forest-fruit',
    'Vindija Vindi Forest fruit juice (0.2 L)',
    'Vindija Vindi Šumsko voće sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 46, protein: 0.3, carbs: 11.0, fibre: 0.3, sugars: 10.5, fat: 0.1, satFat: 0,
      na: 3, k: 115, ca: 9, fe: 0.2, zn: 0.1, mg: 6, vitC: 14, folate: 4,
      vitA: 5, vitE: 0.2, vitK: 0.2, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    ['vitc-enhancer'],
    'blackberry',
  ),

  makeFood(
    'c-vindi-multivitamin',
    'Vindija Vindi Multivitamin ACE juice (0.2 L)',
    'Vindija Vindi Multivitamin ACE sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 42, protein: 0.4, carbs: 10.0, fibre: 0.2, sugars: 9.5, fat: 0.1, satFat: 0,
      na: 3, k: 120, ca: 10, fe: 0.3, zn: 0.1, mg: 6, vitA: 160, vitC: 25, vitE: 2.0, folate: 20,
      vitK: 0.2, ala: 0, se: 0.2, b12: 0.4, vitD: 0, choline: 5, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    ['vitc-enhancer'],
  ),

  makeFood(
    'c-vindi-sour-cherry',
    'Vindija Vindi Sour cherry juice (0.2 L)',
    'Vindija Vindi Višnja sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 49, protein: 0.3, carbs: 11.8, fibre: 0.2, sugars: 11.2, fat: 0.1, satFat: 0,
      na: 3, k: 110, ca: 8, fe: 0.2, zn: 0.1, mg: 5, vitC: 10, folate: 3,
      vitA: 8, vitE: 0.1, vitK: 0.1, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    [],
    'sour cherry',
  ),

  makeFood(
    'c-vindi-iso-sport',
    'Vindija Iso Sport lemon-orange isotonic drink (0.2 L)',
    'Vindija Iso Sport limun-naranča izotonični sok (0.2 L)',
    'beverage',
    {
      kcal: 28, protein: 0, carbs: 6.8, fibre: 0, sugars: 6.5, fat: 0, satFat: 0,
      na: 45, k: 30, ca: 5, fe: 0, zn: 0, mg: 8, vitC: 12, folate: 0,
      vitA: 0, vitE: 0, vitK: 0, ala: 0, se: 0, b12: 0, vitD: 0, choline: 0, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 bottle (500 ml)', 'serving', 1, 500],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    [],
  ),

  makeFood(
    'c-vindi-mandarina',
    'Vindija Vindi Tangerine Cocktail juice (0.2 L)',
    'Vindija Vindi Mandarina Cocktail sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 42, protein: 0.3, carbs: 10.2, fibre: 0.2, sugars: 9.8, fat: 0.1, satFat: 0,
      na: 3, k: 130, ca: 9, fe: 0.2, zn: 0.1, mg: 6, vitC: 20, folate: 8,
      vitA: 25, vitE: 0.2, vitK: 0.1, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    ['vitc-enhancer'],
    'tangerine',
  ),

  makeFood(
    'c-vindi-blueberry',
    'Vindija Vindi Blueberry juice (0.2 L)',
    'Vindija Vindi Borovnica sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 46, protein: 0.3, carbs: 11.0, fibre: 0.3, sugars: 10.5, fat: 0.1, satFat: 0,
      na: 3, k: 100, ca: 8, fe: 0.2, zn: 0.1, mg: 5, vitC: 10, folate: 3,
      vitA: 4, vitE: 0.2, vitK: 0.2, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 3, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    [],
    'blueberry',
  ),

  makeFood(
    'c-vindi-blackcurrant',
    'Vindija Vindi Blackcurrant juice (0.2 L)',
    'Vindija Vindi Crni ribiz sok (0.2 L sokić)',
    'beverage',
    {
      kcal: 48, protein: 0.3, carbs: 11.4, fibre: 0.3, sugars: 10.8, fat: 0.1, satFat: 0,
      na: 3, k: 110, ca: 10, fe: 0.3, zn: 0.1, mg: 6, vitC: 30, folate: 5,
      vitA: 6, vitE: 0.2, vitK: 0.2, ala: 0, se: 0.1, b12: 0, vitD: 0, choline: 4, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tetra pak (0.2 L)', 'serving', 1, 200],
      ['1 sokić (200 ml)', 'piece', 1, 200],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    true,
    ['vitc-enhancer'],
  ),

  // ---------- Zott Jogobella Fruit Yogurts (Everyday Croatian Favorite Yogurts) ----------
  makeFood(
    'c-jogobella-strawberry',
    'Zott Jogobella Strawberry yogurt (150 g)',
    'Zott Jogobella Jagoda voćni jogurt (150 g)',
    'dairy',
    {
      kcal: 95, protein: 3.5, carbs: 14.5, fibre: 0.4, sugars: 13.5, fat: 2.5, satFat: 1.6,
      na: 50, k: 160, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 25, vitC: 2, folate: 10,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 large cup (250 g)', 'serving', 1, 250],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'strawberry',
  ),

  makeFood(
    'c-jogobella-forest-fruit',
    'Zott Jogobella Forest fruit yogurt (150 g)',
    'Zott Jogobella Šumsko voće voćni jogurt (150 g)',
    'dairy',
    {
      kcal: 94, protein: 3.5, carbs: 14.3, fibre: 0.5, sugars: 13.3, fat: 2.5, satFat: 1.6,
      na: 50, k: 160, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 25, vitC: 2, folate: 10,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 large cup (250 g)', 'serving', 1, 250],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'blackberry',
  ),

  makeFood(
    'c-jogobella-blueberry',
    'Zott Jogobella Blueberry yogurt (150 g)',
    'Zott Jogobella Borovnica voćni jogurt (150 g)',
    'dairy',
    {
      kcal: 95, protein: 3.5, carbs: 14.5, fibre: 0.5, sugars: 13.5, fat: 2.5, satFat: 1.6,
      na: 50, k: 155, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 25, vitC: 1, folate: 10,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 large cup (250 g)', 'serving', 1, 250],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'blueberry',
  ),

  makeFood(
    'c-jogobella-cherry',
    'Zott Jogobella Cherry yogurt (150 g)',
    'Zott Jogobella Višnja voćni jogurt (150 g)',
    'dairy',
    {
      kcal: 96, protein: 3.5, carbs: 14.8, fibre: 0.4, sugars: 13.8, fat: 2.5, satFat: 1.6,
      na: 50, k: 155, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 28, vitC: 1, folate: 10,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 large cup (250 g)', 'serving', 1, 250],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'sour cherry',
  ),

  makeFood(
    'c-jogobella-peach',
    'Zott Jogobella Peach & passionfruit yogurt (150 g)',
    'Zott Jogobella Breskva i marakuja voćni jogurt (150 g)',
    'dairy',
    {
      kcal: 94, protein: 3.5, carbs: 14.3, fibre: 0.4, sugars: 13.3, fat: 2.5, satFat: 1.6,
      na: 50, k: 160, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 35, vitC: 2, folate: 10,
      vitD: 0.1, vitE: 0.2, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 large cup (250 g)', 'serving', 1, 250],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'peach',
  ),

  makeFood(
    'c-jogobella-baked-apple',
    'Zott Jogobella Baked apple with cinnamon (150 g)',
    'Zott Jogobella Pečena jabuka s cimetom jogurt (150 g)',
    'dairy',
    {
      kcal: 98, protein: 3.5, carbs: 15.2, fibre: 0.5, sugars: 14.0, fat: 2.5, satFat: 1.6,
      na: 50, k: 155, ca: 120, fe: 0.2, zn: 0.4, mg: 12, vitA: 25, vitC: 1, folate: 10,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 large cup (250 g)', 'serving', 1, 250],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'apple',
  ),

  makeFood(
    'c-jogobella-light',
    'Zott Jogobella Light Strawberry (0% added sugar, 150 g)',
    'Zott Jogobella Light Jagoda jogurt (bez dodanog šećera, 150 g)',
    'dairy',
    {
      kcal: 60, protein: 3.8, carbs: 8.5, fibre: 0.5, sugars: 6.8, fat: 1.1, satFat: 0.7,
      na: 55, k: 165, ca: 130, fe: 0.1, zn: 0.4, mg: 13, vitA: 15, vitC: 2, folate: 10,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
    'strawberry',
  ),

  // ---------- Croatian Everyday Dairy Favorites (Dukat & Vindija) ----------
  makeFood(
    'c-dukat-liquid-yogurt',
    'Dukat Liquid yogurt 2.8% fat',
    'Dukat Tekući jogurt 2.8% m.m.',
    'dairy',
    {
      kcal: 57, protein: 3.2, carbs: 4.5, fibre: 0, sugars: 4.5, fat: 2.8, satFat: 1.8,
      na: 45, k: 150, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 25, vitC: 0.5, folate: 12,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.4, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (180 g)', 'serving', 1, 180],
      ['1 small bottle (330 g)', 'serving', 1, 330],
      ['1 glass (250 ml)', 'cup', 1, 250],
      ['1 bottle (500 g)', 'serving', 1, 500],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
  ),

  makeFood(
    'c-zbregov-liquid-yogurt',
    "'z bregov Liquid yogurt 2.8% fat (Vindija)",
    "'z bregov Tekući jogurt 2.8% m.m. (Vindija)",
    'dairy',
    {
      kcal: 57, protein: 3.2, carbs: 4.5, fibre: 0, sugars: 4.5, fat: 2.8, satFat: 1.8,
      na: 45, k: 150, ca: 120, fe: 0.1, zn: 0.4, mg: 12, vitA: 25, vitC: 0.5, folate: 12,
      vitD: 0.1, vitE: 0.1, vitK: 0.2, ala: 0, se: 2.5, b12: 0.4, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (180 g)', 'serving', 1, 180],
      ['1 small bottle (330 g)', 'serving', 1, 330],
      ['1 glass (250 ml)', 'cup', 1, 250],
      ['1 bottle (500 g)', 'serving', 1, 500],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
  ),

  makeFood(
    'c-dukat-posni-sir',
    'Dukat Fresh low-fat cottage cheese (Posni sir)',
    'Dukat Posni svježi sir (Zagrebački sir)',
    'dairy',
    {
      kcal: 75, protein: 12.5, carbs: 3.5, fibre: 0, sugars: 3.5, fat: 1.2, satFat: 0.8,
      na: 80, k: 130, ca: 95, fe: 0.2, zn: 0.6, mg: 11, vitA: 10, vitC: 0, folate: 15,
      vitD: 0.1, vitE: 0.1, vitK: 0.1, ala: 0, se: 5.5, b12: 0.5, choline: 18, caffeine: 0, alcohol: 0,
    },
    [
      ['1 portion (150 g)', 'serving', 1, 150],
      ['1 portion (200 g)', 'serving', 1, 200],
      ['1 tub (500 g)', 'serving', 1, 500],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
  ),

  makeFood(
    'c-dukatos-greek-yogurt',
    'Dukatos Greek style plain yogurt (150 g)',
    'Dukatos Grčki tip jogurta natur (150 g)',
    'dairy',
    {
      kcal: 125, protein: 3.2, carbs: 4.2, fibre: 0, sugars: 4.2, fat: 10.0, satFat: 6.5,
      na: 45, k: 140, ca: 115, fe: 0.1, zn: 0.4, mg: 11, vitA: 85, vitC: 0.5, folate: 10,
      vitD: 0.2, vitE: 0.2, vitK: 0.3, ala: 0, se: 2.2, b12: 0.3, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['100 g', 'other', 1, 100],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
  ),

  makeFood(
    'c-monte-dessert',
    'Zott Monte chocolate hazelnut milk dessert (150 g)',
    'Zott Monte čokolada i lješnjak mliječni desert (150 g)',
    'dairy',
    {
      kcal: 195, protein: 2.8, carbs: 16.8, fibre: 0.8, sugars: 15.5, fat: 13.2, satFat: 7.8,
      na: 55, k: 160, ca: 120, fe: 0.5, zn: 0.5, mg: 20, vitA: 45, vitC: 0.5, folate: 8,
      vitD: 0.1, vitE: 0.8, vitK: 0.3, ala: 0.1, se: 2.0, b12: 0.2, choline: 16, caffeine: 2, alcohol: 0,
    },
    [
      ['1 cup (150 g)', 'serving', 1, 150],
      ['1 small cup (55 g)', 'piece', 1, 55],
      ['4 small cups (220 g)', 'serving', 1, 220],
    ],
    false,
    ['calcium-rich'],
  ),

  makeFood(
    'c-dukatela',
    'Dukatela Cream cheese spread original',
    'Dukatela Mliječni namaz original',
    'dairy',
    {
      kcal: 245, protein: 6.0, carbs: 3.5, fibre: 0, sugars: 3.5, fat: 23.0, satFat: 14.5,
      na: 350, k: 120, ca: 110, fe: 0.1, zn: 0.5, mg: 10, vitA: 180, vitC: 0, folate: 12,
      vitD: 0.3, vitE: 0.5, vitK: 0.5, ala: 0, se: 3.5, b12: 0.4, choline: 20, caffeine: 0, alcohol: 0,
    },
    [
      ['1 portion / slice spread (30 g)', 'serving', 1, 30],
      ['1 small tub (70 g)', 'piece', 1, 70],
      ['1 tub (150 g)', 'serving', 1, 150],
    ],
    false,
    ['calcium-rich'],
  ),

  makeFood(
    'c-zdenka-sir',
    'Zdenka Processed cheese triangles (Topljeni sir)',
    'Zdenka Topljeni sir trokutići',
    'dairy',
    {
      kcal: 240, protein: 11.5, carbs: 4.0, fibre: 0, sugars: 4.0, fat: 20.0, satFat: 12.5,
      na: 850, k: 110, ca: 350, fe: 0.2, zn: 1.5, mg: 18, vitA: 190, vitC: 0, folate: 15,
      vitD: 0.3, vitE: 0.4, vitK: 0.5, ala: 0, se: 12, b12: 0.8, choline: 22, caffeine: 0, alcohol: 0,
    },
    [
      ['1 triangle (17.5 g)', 'piece', 1, 17.5],
      ['2 triangles (35 g)', 'piece', 2, 35],
      ['1 portion (50 g)', 'serving', 1, 50],
    ],
    false,
    ['calcium-rich', 'inhibits-iron-zinc'],
  ),

  makeFood(
    'c-zbregov-cokoladno-mlijeko',
    "'z bregov Chocolate milk (Vindija)",
    "'z bregov Čokoladno mlijeko (Vindija)",
    'dairy',
    {
      kcal: 68, protein: 3.3, carbs: 10.5, fibre: 0.5, sugars: 10.0, fat: 1.3, satFat: 0.8,
      na: 45, k: 165, ca: 115, fe: 0.4, zn: 0.4, mg: 16, vitA: 15, vitC: 0.5, folate: 8,
      vitD: 0.1, vitE: 0.2, vitK: 0.1, ala: 0, se: 2.8, b12: 0.3, choline: 16, caffeine: 2, alcohol: 0,
    },
    [
      ['1 small carton (200 ml / 0.2 L)', 'serving', 1, 200],
      ['1 bottle (500 ml)', 'serving', 1, 500],
      ['1 glass (250 ml)', 'cup', 1, 250],
    ],
    false,
    ['calcium-rich'],
  ),

  // ---------- Croatian Bakery & Traditional Dishes ----------
  makeFood(
    'c-zagorski-strukli',
    'Zagorski štrukli with cottage cheese (baked/boiled)',
    'Zagorski štrukli sa sirom (zapečeni / kuhani)',
    'meal',
    {
      kcal: 210, protein: 7.5, carbs: 24.0, fibre: 1.2, sugars: 2.0, fat: 9.5, satFat: 4.8,
      na: 420, k: 130, ca: 120, fe: 1.1, zn: 0.8, mg: 18, vitA: 95, vitC: 0.2, folate: 25,
      vitD: 0.2, vitE: 0.6, vitK: 1.5, ala: 0.1, se: 12, b12: 0.5, choline: 25, caffeine: 0, alcohol: 0,
    },
    [
      ['1 štrukalj (150 g)', 'piece', 1, 150],
      ['2 štrukla / 1 portion (300 g)', 'serving', 1, 300],
      ['1 small piece (100 g)', 'piece', 1, 100],
    ],
    false,
    ['calcium-rich'],
  ),

  makeFood(
    'c-varazdinski-klipic',
    'Varaždinski klipić / Bakery bread roll',
    'Varaždinski klipić (pekarski klipić)',
    'baked',
    {
      kcal: 290, protein: 8.5, carbs: 52.0, fibre: 2.5, sugars: 2.0, fat: 5.5, satFat: 2.2,
      na: 580, k: 140, ca: 30, fe: 1.8, zn: 0.9, mg: 22, vitA: 20, vitC: 0, folate: 45,
      vitD: 0, vitE: 0.5, vitK: 1.0, ala: 0.1, se: 18, b12: 0.1, choline: 15, caffeine: 0, alcohol: 0,
    },
    [
      ['1 klipić (50 g)', 'piece', 1, 50],
      ['2 klipića (100 g)', 'piece', 2, 100],
      ['3 klipića (150 g)', 'serving', 1, 150],
    ],
    false,
    ['nonheme-iron'],
  ),

  makeFood(
    'c-strudla-sir',
    'Cottage cheese strudel (Savijača od sira)',
    'Savijača od sira (štrudla sa sirom)',
    'baked',
    {
      kcal: 240, protein: 8.0, carbs: 28.0, fibre: 1.2, sugars: 5.5, fat: 10.5, satFat: 5.2,
      na: 380, k: 130, ca: 110, fe: 1.0, zn: 0.7, mg: 16, vitA: 90, vitC: 0.2, folate: 22,
      vitD: 0.2, vitE: 0.6, vitK: 1.2, ala: 0.1, se: 11, b12: 0.4, choline: 22, caffeine: 0, alcohol: 0,
    },
    [
      ['1 piece (150 g)', 'piece', 1, 150],
      ['1 small slice (100 g)', 'slice', 1, 100],
      ['1 large portion (200 g)', 'serving', 1, 200],
    ],
    false,
    ['calcium-rich'],
  ),

  makeFood(
    'c-strudla-jabuka',
    'Apple strudel (Savijača od jabuka)',
    'Savijača od jabuka (štrudla od jabuka)',
    'baked',
    {
      kcal: 215, protein: 2.5, carbs: 35.0, fibre: 2.2, sugars: 18.0, fat: 7.5, satFat: 2.8,
      na: 220, k: 120, ca: 20, fe: 0.8, zn: 0.3, mg: 12, vitA: 25, vitC: 3.5, folate: 18,
      vitD: 0, vitE: 0.8, vitK: 2.0, ala: 0.1, se: 6, b12: 0, choline: 10, caffeine: 0, alcohol: 0,
    },
    [
      ['1 piece (150 g)', 'piece', 1, 150],
      ['1 slice (100 g)', 'slice', 1, 100],
      ['1 portion (125 g)', 'serving', 1, 125],
    ],
    false,
    [],
    'apple',
  ),

  makeFood(
    'c-krafna-cokolada',
    'Donut with chocolate cream / Nutella (Krafna s čokoladom)',
    'Krafna s čokoladom / Nutellom',
    'baked',
    {
      kcal: 385, protein: 6.5, carbs: 48.0, fibre: 2.5, sugars: 22.0, fat: 18.5, satFat: 7.5,
      na: 340, k: 180, ca: 50, fe: 1.5, zn: 0.8, mg: 28, vitA: 40, vitC: 0.2, folate: 35,
      vitD: 0.1, vitE: 1.2, vitK: 3.5, ala: 0.2, se: 12, b12: 0.2, choline: 25, caffeine: 3, alcohol: 0,
    },
    [
      ['1 krafna (80 g)', 'piece', 1, 80],
      ['1 large krafna (100 g)', 'piece', 1, 100],
    ],
    false,
    [],
  ),

  makeFood(
    'c-krafna-marmelada',
    'Donut with apricot marmalade / jam (Krafna s marmeladom)',
    'Krafna s marmeladom (krafna s pekmezom)',
    'baked',
    {
      kcal: 340, protein: 5.8, carbs: 51.0, fibre: 1.8, sugars: 23.0, fat: 12.5, satFat: 4.5,
      na: 310, k: 140, ca: 35, fe: 1.2, zn: 0.6, mg: 18, vitA: 30, vitC: 1.5, folate: 32,
      vitD: 0.1, vitE: 1.0, vitK: 3.0, ala: 0.2, se: 10, b12: 0.1, choline: 20, caffeine: 0, alcohol: 0,
    },
    [
      ['1 krafna (75 g)', 'piece', 1, 75],
      ['1 large krafna (100 g)', 'piece', 1, 100],
    ],
    false,
    [],
    'apricot',
  ),

  makeFood(
    'c-satars',
    'Sataraš (stewed peppers, tomatoes and onions)',
    'Sataraš (domaći sataraš s paprikom i rajčicom)',
    'meal',
    {
      kcal: 65, protein: 1.5, carbs: 6.5, fibre: 2.2, sugars: 4.2, fat: 3.8, satFat: 0.5,
      na: 280, k: 260, ca: 22, fe: 0.7, zn: 0.3, mg: 16, vitA: 95, vitC: 45, folate: 25,
      vitD: 0, vitE: 1.5, vitK: 8.5, ala: 0.1, se: 0.5, b12: 0, choline: 12, caffeine: 0, alcohol: 0,
    },
    [
      ['1 portion (200 g)', 'serving', 1, 200],
      ['1 deep plate (300 g)', 'serving', 1, 300],
      ['1 cup (150 g)', 'cup', 1, 150],
    ],
    true,
    ['vitc-enhancer'],
    'bell pepper',
  ),

  // ---------- Croatian Sweets & Snack Favorites (Kraš, Podravka, Franck) ----------
  makeFood(
    'c-cokolino',
    'Podravka Čokolino (prepared with milk)',
    'Podravka Čokolino (pripremljen s toplim mlijekom)',
    'cereal',
    {
      kcal: 105, protein: 3.8, carbs: 16.5, fibre: 1.2, sugars: 11.5, fat: 2.5, satFat: 1.4,
      na: 55, k: 180, ca: 130, fe: 1.8, zn: 0.8, mg: 25, vitA: 80, vitC: 8.0, folate: 22,
      vitD: 0.5, vitE: 1.2, vitK: 0.5, ala: 0, se: 4.5, b12: 0.4, choline: 18, caffeine: 2, alcohol: 0,
    },
    [
      ['1 bowl / porcija (30 g + 200 ml milk = 230 g)', 'serving', 1, 230],
      ['1 large bowl (45 g + 300 ml milk = 345 g)', 'serving', 1, 345],
      ['1 tbsp dry flakes (10 g)', 'tbsp', 1, 10],
    ],
    false,
    ['calcium-rich'],
  ),

  makeFood(
    'c-domacica-keks',
    'Kraš Domaćica chocolate coated tea biscuits',
    'Kraš Domaćica keks (čajno pecivo s čokoladom)',
    'sweets',
    {
      kcal: 485, protein: 6.0, carbs: 66.0, fibre: 3.2, sugars: 32.0, fat: 21.5, satFat: 12.0,
      na: 280, k: 210, ca: 45, fe: 2.2, zn: 0.8, mg: 35, vitA: 30, vitC: 0, folate: 25,
      vitD: 0.1, vitE: 0.8, vitK: 1.5, ala: 0.1, se: 8, b12: 0.2, choline: 20, caffeine: 4, alcohol: 0,
    },
    [
      ['1 biscuit (12.5 g)', 'piece', 1, 12.5],
      ['3 biscuits (38 g)', 'piece', 3, 38],
      ['5 biscuits (63 g)', 'piece', 5, 63],
      ['1 portion (50 g)', 'serving', 1, 50],
    ],
    false,
    [],
  ),

  makeFood(
    'c-napolitanke-kras',
    'Kraš Napolitanke chocolate & hazelnut wafers',
    'Kraš Napolitanke čokolada i nougat',
    'sweets',
    {
      kcal: 530, protein: 5.5, carbs: 64.0, fibre: 2.8, sugars: 38.0, fat: 28.0, satFat: 14.5,
      na: 180, k: 240, ca: 55, fe: 2.0, zn: 0.9, mg: 38, vitA: 25, vitC: 0, folate: 20,
      vitD: 0.1, vitE: 1.2, vitK: 1.2, ala: 0.1, se: 7, b12: 0.2, choline: 22, caffeine: 5, alcohol: 0,
    },
    [
      ['2 wafers (30 g)', 'piece', 2, 30],
      ['4 wafers (60 g)', 'piece', 4, 60],
      ['1 portion (50 g)', 'serving', 1, 50],
    ],
    false,
    [],
  ),

  makeFood(
    'c-bajadera',
    'Kraš Bajadera nougat praline',
    'Kraš Bajadera nougat pralina',
    'sweets',
    {
      kcal: 550, protein: 6.5, carbs: 52.0, fibre: 3.5, sugars: 46.0, fat: 34.0, satFat: 12.5,
      na: 60, k: 310, ca: 70, fe: 2.2, zn: 1.2, mg: 65, vitA: 15, vitC: 0.5, folate: 22,
      vitD: 0, vitE: 4.5, vitK: 1.8, ala: 0.2, se: 5, b12: 0.1, choline: 25, caffeine: 6, alcohol: 0,
    },
    [
      ['1 bajadera (12.5 g)', 'piece', 1, 12.5],
      ['2 bajadere (25 g)', 'piece', 2, 25],
      ['4 bajadere (50 g)', 'piece', 4, 50],
    ],
    false,
    [],
    'almond',
  ),

  makeFood(
    'c-bananko',
    'Kraš Bananko chocolate covered banana foam bar',
    'Kraš Bananko (čokoladna bananica)',
    'sweets',
    {
      kcal: 390, protein: 2.5, carbs: 74.0, fibre: 1.2, sugars: 65.0, fat: 9.5, satFat: 5.5,
      na: 80, k: 120, ca: 30, fe: 0.8, zn: 0.4, mg: 18, vitA: 10, vitC: 0, folate: 10,
      vitD: 0, vitE: 0.4, vitK: 0.8, ala: 0, se: 3, b12: 0.1, choline: 12, caffeine: 3, alcohol: 0,
    },
    [
      ['1 bananko (30 g)', 'piece', 1, 30],
      ['2 bananka (60 g)', 'piece', 2, 60],
    ],
    false,
    [],
  ),

  makeFood(
    'c-zivotinjsko-carstvo',
    'Kraš Životinjsko carstvo milk chocolate bar (15 g)',
    'Kraš Životinjsko carstvo mliječna čokoladica (15 g)',
    'sweets',
    {
      kcal: 545, protein: 7.5, carbs: 56.0, fibre: 2.0, sugars: 54.0, fat: 32.0, satFat: 19.5,
      na: 90, k: 320, ca: 190, fe: 1.5, zn: 1.1, mg: 45, vitA: 60, vitC: 0.5, folate: 12,
      vitD: 0.4, vitE: 0.6, vitK: 1.0, ala: 0.1, se: 6, b12: 0.6, choline: 25, caffeine: 8, alcohol: 0,
    },
    [
      ['1 čokoladica (15 g)', 'piece', 1, 15],
      ['2 čokoladice (30 g)', 'piece', 2, 30],
    ],
    false,
    ['calcium-rich'],
  ),

  makeFood(
    'c-lino-lada',
    'Podravka Lino Lada hazelnut spread (Duo / Gold)',
    'Podravka Lino Lada namaz od lješnjaka (Duo / Gold)',
    'sweets',
    {
      kcal: 545, protein: 6.0, carbs: 56.0, fibre: 2.2, sugars: 53.0, fat: 32.5, satFat: 9.8,
      na: 65, k: 280, ca: 140, fe: 1.4, zn: 0.9, mg: 42, vitA: 40, vitC: 0.2, folate: 15,
      vitD: 0.2, vitE: 3.5, vitK: 1.2, ala: 0.1, se: 4, b12: 0.3, choline: 22, caffeine: 3, alcohol: 0,
    },
    [
      ['1 žlica / tablespoon (20 g)', 'tbsp', 1, 20],
      ['2 žlice / 1 portion (40 g)', 'serving', 1, 40],
      ['1 tsp / žličica (10 g)', 'tsp', 1, 10],
    ],
    false,
    ['calcium-rich'],
    'hazelnut',
  ),

  makeFood(
    'c-cedevita',
    'Cedevita vitamin drink (Orange / Lemon, 1 glass)',
    'Cedevita vitaminski napitak (naranča / limun, 1 čaša)',
    'beverage',
    {
      kcal: 380, protein: 0, carbs: 90.0, fibre: 0, sugars: 90.0, fat: 0, satFat: 0,
      na: 220, k: 50, ca: 20, fe: 0, zn: 0, mg: 5, vitC: 450, vitA: 200, folate: 200,
      vitE: 60, vitD: 0, vitK: 0, ala: 0, se: 0, b12: 12, choline: 0, caffeine: 0, alcohol: 0,
    },
    [
      ['1 čaša / glass (19 g powder in 250 ml = 72 kcal)', 'serving', 1, 19],
      ['1 sachet / vrećica (19 g)', 'piece', 1, 19],
      ['2 žličice / 2 tsp (15 g)', 'tsp', 2, 15],
    ],
    true,
    ['vitc-enhancer'],
  ),

  makeFood(
    'c-cipi-cips',
    'Franck Čipi Čips salted potato chips',
    'Franck Čipi Čips slani krumpir čips',
    'snacks',
    {
      kcal: 535, protein: 6.0, carbs: 51.0, fibre: 4.2, sugars: 0.8, fat: 33.0, satFat: 4.5,
      na: 550, k: 980, ca: 25, fe: 1.6, zn: 0.9, mg: 55, vitA: 0, vitC: 18, folate: 38,
      vitD: 0, vitE: 3.5, vitK: 12.0, ala: 0.8, se: 7, b12: 0, choline: 45, caffeine: 0, alcohol: 0,
    },
    [
      ['1 small bag (40 g)', 'piece', 1, 40],
      ['1 serving / zdjelica (30 g)', 'serving', 1, 30],
      ['1 large bag (130 g)', 'serving', 1, 130],
    ],
    true,
    ['nonheme-iron'],
    'potato',
  ),

  makeFood(
    'c-smoki',
    'Smoki peanut flips (Kikiriki flips)',
    'Smoki kikiriki flips',
    'snacks',
    {
      kcal: 515, protein: 13.0, carbs: 52.0, fibre: 3.8, sugars: 2.2, fat: 28.0, satFat: 6.5,
      na: 680, k: 380, ca: 40, fe: 1.8, zn: 1.5, mg: 65, vitA: 0, vitC: 0, folate: 42,
      vitD: 0, vitE: 3.8, vitK: 4.5, ala: 0.2, se: 8, b12: 0, choline: 40, caffeine: 0, alcohol: 0,
    },
    [
      ['1 small bag (50 g)', 'piece', 1, 50],
      ['1 large bag (150 g)', 'serving', 1, 150],
      ['1 serving (30 g)', 'serving', 1, 30],
    ],
    true,
    ['nonheme-iron'],
    'peanut',
  ),

  makeFood(
    'c-ajvar',
    'Podravka Ajvar mild roasted pepper spread',
    'Podravka Ajvar blagi (domaći uprženi ajvar)',
    'sauce_soup',
    {
      kcal: 85, protein: 1.5, carbs: 9.0, fibre: 2.8, sugars: 6.5, fat: 4.5, satFat: 0.6,
      na: 480, k: 280, ca: 25, fe: 0.8, zn: 0.3, mg: 18, vitA: 110, vitC: 35, folate: 20,
      vitD: 0, vitE: 1.8, vitK: 7.5, ala: 0.1, se: 0.5, b12: 0, choline: 14, caffeine: 0, alcohol: 0,
    },
    [
      ['1 tablespoon / žlica (20 g)', 'tbsp', 1, 20],
      ['1 portion (50 g)', 'serving', 1, 50],
      ['1 small jar (350 g)', 'serving', 1, 350],
    ],
    true,
    ['vitc-enhancer'],
    'bell pepper',
  ),

  makeFood(
    'c-sports-factory-protein-iced-coffee',
    'Sports Factory Protein Iced Coffee (Caramel Coffee)',
    'Sports Factory Protein Iced Coffee ledena kava s proteinom (Caramel Coffee)',
    'dairy',
    {
      kcal: 350, protein: 66.7, carbs: 11.5, fibre: 0.5, sugars: 8.3, fat: 4.0, satFat: 2.5,
      na: 220, k: 380, ca: 450, fe: 0.5, zn: 0.8, mg: 45, vitA: 0, vitC: 0, folate: 0,
      vitD: 0, vitE: 0, vitK: 0, ala: 0, se: 12, b12: 1.2, choline: 25, caffeine: 220, alcohol: 0,
    },
    [
      ['1 scoop / portion (30 g) · 20g protein', 'serving', 1, 30],
      ['2 scoops / shaker (60 g) · 40g protein', 'serving', 2, 60],
      ['1 tablespoon / žlica (15 g) · 10g protein', 'tbsp', 1, 15],
      ['1 tub (300 g) · 10 portions', 'serving', 1, 300],
    ],
    false,
    [],
    null,
  ),

  makeFood(
    'c-mogador-dobra-zobena-kasa',
    'Mogador Dobra zobena kaša (instant oatmeal)',
    'Mogador Dobra zobena kaša (instant zobena kaša)',
    'cereal',
    {
      kcal: 413, protein: 8.0, carbs: 65.0, fibre: 6.5, sugars: 14.0, fat: 12.0, satFat: 1.4,
      na: 156, k: 250, ca: 60, fe: 2.5, zn: 1.5, mg: 75, vitA: 0, vitC: 19.49, folate: 48.73,
      vitD: 0, vitE: 2.92, vitK: 0, ala: 0.1, se: 8, b12: 0.61, choline: 20, caffeine: 0, alcohol: 0,
    },
    [
      ['1 sachet / vrećica (65 g) · 268 kcal', 'serving', 1, 65],
      ['2 sachets / vrećice (130 g) · 536 kcal', 'serving', 2, 130],
      ['100 g · 413 kcal', 'serving', 1, 100],
    ],
    true,
    ['nonheme-iron'],
    'oats',
  ),

  makeFood(
    'c-jana-ice-tea-peach',
    'Jana Ice Tea Peach',
    'Jana Ice Tea Breskva',
    'beverage',
    {
      kcal: 29, protein: 0, carbs: 7.2, fibre: 0, sugars: 7.1, fat: 0, satFat: 0,
      na: 12, k: 15, ca: 2, fe: 0, zn: 0, mg: 1, vitC: 0, folate: 0,
      vitA: 0, vitE: 0, vitK: 0, ala: 0, se: 0, b12: 0, vitD: 0, choline: 0, caffeine: 2, alcohol: 0,
    },
    [
      ['1 glass (250 ml) · 73 kcal', 'cup', 1, 250],
      ['1 small glass (200 ml) · 58 kcal', 'serving', 1, 200],
      ['1 bottle (500 ml) · 145 kcal', 'serving', 1, 500],
      ['100 ml · 29 kcal', 'serving', 1, 100],
    ],
    true,
    [],
    null,
  ),

  makeFood(
    'c-merci-chocolates',
    'Merci Chocolates (Finest Selection)',
    'Merci čokoladice (Finest Selection)',
    'sweets',
    {
      kcal: 562, protein: 7.4, carbs: 49.8, fibre: 3.0, sugars: 47.9, fat: 36.2, satFat: 19.9,
      na: 65, k: 380, ca: 150, fe: 3.5, zn: 1.2, mg: 65, vitC: 0, folate: 5,
      vitA: 25, vitE: 1.5, vitK: 3, ala: 0.05, se: 4, b12: 0.3, vitD: 0, choline: 15, caffeine: 25, alcohol: 0,
    },
    [
      ['1 piece / komad (12.5 g) · 70 kcal', 'piece', 1, 12.5],
      ['2 pieces / komada (25 g) · 141 kcal', 'serving', 2, 25],
      ['3 pieces / komada (37.5 g) · 211 kcal', 'serving', 3, 37.5],
      ['100 g · 562 kcal', 'serving', 1, 100],
    ],
    true,
    [],
    null,
  ),

  makeFood(
    'c-cappuccino-3in1',
    'Cappuccino 3 in 1',
    'Cappuccino 3 u 1',
    'beverage',
    {
      kcal: 425, protein: 3.0, carbs: 76.0, fibre: 0.5, sugars: 58.0, fat: 12.0, satFat: 10.5,
      na: 320, k: 350, ca: 50, fe: 0.5, zn: 0.2, mg: 25, vitC: 0, folate: 0,
      vitA: 0, vitE: 0, vitK: 0, ala: 0, se: 1, b12: 0.1, vitD: 0, choline: 5, caffeine: 305, alcohol: 0,
    },
    [
      ['1 sachet / vrećica (18 g) · 77 kcal', 'serving', 1, 18],
      ['2 sachets / vrećice (36 g) · 153 kcal', 'serving', 2, 36],
      ['100 g · 425 kcal', 'serving', 1, 100],
    ],
    true,
    [],
    null,
  ),
];
