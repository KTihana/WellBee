import type { AbsorbTag, Food, HouseholdUnit, Nutrients, Portion } from './types.ts';
import { NUTRIENT_KEYS } from './types.ts';

const nullNutrients = (): Nutrients => {
  const n = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) n[k] = null;
  return n;
};

type MacroSpec = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre?: number;
  sugars?: number;
  satFat?: number;
  ca?: number;
  fe?: number;
  zn?: number;
  b12?: number;
  vitE?: number;
  ala?: number;
  caffeine?: number;
};

const item = (
  id: string,
  en: string,
  hr: string,
  category: Food['category'],
  m: MacroSpec,
  portions: [string, HouseholdUnit, number, number][],
  vegan: boolean,
  barcode: string | null = null,
  absorb: AbsorbTag[] = [],
): Food => ({
  id,
  source: 'usda-sr',
  en,
  hr,
  nameHrSource: 'curated',
  category,
  barcode,
  portions: portions.map(([label, unit, qty, grams]): Portion => ({ label, unit, qty, grams })),
  nutrients: { ...nullNutrients(), ...m },
  vegetarian: true,
  vegan,
  dailyDozen: null,
  plantSpecies: null,
  gi: null,
  giSource: null,
  glPer100g: null,
  absorb,
  priceId: null,
  tags: [],
});

/**
 * Curated everyday Croatian supermarket, high-protein dairy, coffee-shop, and bakery staples
 * (Konzum, Lidl, Spar, Kaufland, DM, Müller, Mlinar, Dubravica, Pan-Pek, Dukat, 'z bregov, Podravka, Kraš).
 */
export const CROATIA_CURATED_FOODS: Food[] = [
  // ---- High-protein Croatian dairy (Dukat, 'z bregov, Lidl Milbona/Pilos, Meggle, President, ABC) ----
  item('hr-zbregov-prot-pud', "'z bregov Protein Pudding (Vindija)", "'z bregov Protein puding (čokolada / vanilija)", 'dairy',
    { kcal: 78, protein: 10, carbs: 5.5, sugars: 4.2, fat: 1.6, satFat: 1.0, ca: 120 },
    [['1 cup (200 g)', 'serving', 1, 200]], false, '3850108019729', ['calcium-rich']),
  item('hr-zbregov-prot-shake', "'z bregov Protein Drink 50g (Vindija)", "'z bregov Protein napitak / shake (Vindija)", 'dairy',
    { kcal: 64, protein: 10, carbs: 4.8, sugars: 4.5, fat: 0.4, satFat: 0.3, ca: 120 },
    [['1 bottle (500 ml)', 'serving', 1, 500], ['Half bottle (250 ml)', 'cup', 1, 250]], false, '3850108018364', ['calcium-rich']),
  item('hr-milbona-prot-pud', 'Milbona High Protein Pudding (Lidl)', 'Milbona High Protein puding (Lidl)', 'dairy',
    { kcal: 76, protein: 10, carbs: 5.4, sugars: 4.0, fat: 1.5, satFat: 1.0, ca: 120 },
    [['1 cup (200 g)', 'serving', 1, 200]], false, '4056489148722', ['calcium-rich']),
  item('hr-pilos-skyr', 'Pilos Skyr Natural (Lidl)', 'Pilos Skyr natur (Lidl)', 'dairy',
    { kcal: 63, protein: 11, carbs: 4.0, sugars: 4.0, fat: 0.2, satFat: 0.1, ca: 150 },
    [['1 small cup (150 g)', 'serving', 1, 150], ['Half tub (250 g)', 'serving', 1, 250]], false, null, ['calcium-rich']),
  item('hr-abc-sir', 'ABC Fresh Cream Cheese (Belje)', 'ABC svježi krem sir (Belje)', 'dairy',
    { kcal: 245, protein: 6.5, carbs: 3.0, sugars: 3.0, fat: 23, satFat: 15, ca: 95 },
    [['1 tbsp (20 g)', 'tbsp', 1, 20], ['1 small pack (100 g)', 'serving', 1, 100]], false, '3850104200107', ['calcium-rich']),
  item('hr-dukat-baktiv', 'Dukat b.Aktiv LGG Yogurt', 'Dukat b.Aktiv LGG tekući jogurt', 'dairy',
    { kcal: 44, protein: 3.3, carbs: 4.5, sugars: 4.5, fat: 1.5, satFat: 1.0, ca: 120 },
    [['1 bottle (330 g)', 'serving', 1, 330], ['1 glass (200 g)', 'cup', 1, 200]], false, '3850108020060', ['calcium-rich']),
  item('hr-kefir', "Kefir ('z bregov / Dukat)", "Kefir ('z bregov / Dukat)", 'dairy',
    { kcal: 56, protein: 3.3, carbs: 4.0, sugars: 4.0, fat: 2.8, satFat: 1.8, ca: 120 },
    [['1 glass (200 ml)', 'cup', 1, 200], ['1 cup (250 ml)', 'cup', 1, 250]], false, null, ['calcium-rich']),
  item('hr-president-posni', 'President Cottage / Low-fat Curd Cheese', 'President posni / zrnati sir', 'dairy',
    { kcal: 88, protein: 12.5, carbs: 3.5, sugars: 3.2, fat: 2.5, satFat: 1.6, ca: 110 },
    [['1 cup (200 g)', 'serving', 1, 200], ['Half pack (100 g)', 'serving', 1, 100]], false, null, ['calcium-rich']),
  item('hr-dukat-brzo-fino', 'Dukat Brzo & Fino Cooking Cream 20%', 'Dukat Brzo & Fino vrhnje za kuhanje', 'dairy',
    { kcal: 211, protein: 2.6, carbs: 4.0, sugars: 3.8, fat: 20, satFat: 13 },
    [['1 tbsp (15 ml)', 'tbsp', 1, 15], ['1 small pack (200 ml)', 'serving', 1, 200]], false),
  item('hr-zdenka-trokut', 'Zdenka Classic Processed Cheese Triangle', 'Zdenka topljeni sir (trokut)', 'dairy',
    { kcal: 255, protein: 12.5, carbs: 3.5, fat: 21, satFat: 13.5, ca: 320 },
    [['1 triangle (17.5 g)', 'piece', 1, 18], ['2 triangles (35 g)', 'piece', 2, 35]], false, '3850157110019', ['calcium-rich']),

  // ---- Croatian Bakery / Pekara (Mlinar, Dubravica, Pan-Pek, Lidl) ----
  item('hr-pekara-slanac', 'Salted Bread Stick (Slanac)', 'Slanac (pekara)', 'grain',
    { kcal: 280, protein: 8.5, carbs: 54, fibre: 2.2, fat: 3.2, satFat: 0.6 },
    [['1 piece (85 g)', 'piece', 1, 85]], true),
  item('hr-pekara-perec', 'Croatian Pretzel (Perec)', 'Perec (pekara)', 'grain',
    { kcal: 295, protein: 9.0, carbs: 56, fibre: 2.4, fat: 3.5, satFat: 0.8 },
    [['1 piece (90 g)', 'piece', 1, 90]], true),
  item('hr-pekara-kiflica', 'Soft Bread Roll (Kiflica)', 'Kiflica (pekara)', 'grain',
    { kcal: 298, protein: 8.8, carbs: 52, fibre: 2.0, fat: 6.0, satFat: 2.2 },
    [['1 piece (70 g)', 'piece', 1, 70], ['2 pieces (140 g)', 'piece', 2, 140]], false),
  item('hr-pekara-kroasan-maslac', 'Butter Croissant (Bakery)', 'Kroasan s maslacem (pekara)', 'grain',
    { kcal: 406, protein: 8.2, carbs: 45, sugars: 11, fibre: 2.5, fat: 21, satFat: 12 },
    [['1 croissant (65 g)', 'piece', 1, 65]], false),
  item('hr-pekara-kroasan-cok', 'Chocolate Croissant (Bakery)', 'Kroasan s čokoladom (pekara)', 'grain',
    { kcal: 428, protein: 7.5, carbs: 49, sugars: 18, fibre: 2.8, fat: 22, satFat: 11 },
    [['1 croissant (80 g)', 'piece', 1, 80]], false),
  item('hr-pekara-kukuruzni', 'Croatian Cornbread (Kukuruzni kruh)', 'Kukuruzni kruh', 'grain',
    { kcal: 258, protein: 7.2, carbs: 49, fibre: 3.2, fat: 3.4, satFat: 0.6 },
    [['1 slice (45 g)', 'slice', 1, 45], ['2 slices (90 g)', 'slice', 2, 90]], true),
  item('hr-pekara-proteinski', 'High-Protein Seeded Bread', 'Proteinski kruh (sa sjemenkama)', 'grain',
    { kcal: 268, protein: 22, carbs: 11, fibre: 9.5, fat: 13, satFat: 1.8, fe: 3.0 },
    [['1 slice (45 g)', 'slice', 1, 45], ['2 slices (90 g)', 'slice', 2, 90]], true),
  item('hr-pekara-krumpirusa', 'Potato Filo Pie (Krumpiruša)', 'Pita krumpiruša (burek s krumpirom)', 'grain',
    { kcal: 245, protein: 5.5, carbs: 32, fibre: 2.4, fat: 10.5, satFat: 2.5 },
    [['1 portion (250 g)', 'serving', 1, 250], ['Half portion (125 g)', 'serving', 1, 125]], true),
  item('hr-pekara-zeljanica', 'Spinach & Cheese Filo Pie (Zeljanica)', 'Pita zeljanica (sa špinatom i sirom)', 'grain',
    { kcal: 252, protein: 9.5, carbs: 25, fibre: 2.2, fat: 12.5, satFat: 5.5, ca: 150, fe: 1.8 },
    [['1 portion (250 g)', 'serving', 1, 250], ['Half portion (125 g)', 'serving', 1, 125]], false),
  item('hr-pekara-pogacica-sir', 'Cheese Puff Pastry (Pogačica sa sirom)', 'Pogačica sa sirom (pekara)', 'grain',
    { kcal: 365, protein: 11, carbs: 35, fibre: 1.8, fat: 20, satFat: 10 },
    [['1 piece (80 g)', 'piece', 1, 80]], false),

  // ---- DM / dmBio, Alpro & Vegetarian Croatian Supermarket Staples ----
  item('hr-dmbio-zobeno', 'dmBio Oat Drink Barista / Natural', 'dmBio zobeni napitak (Barista / natur)', 'beverage',
    { kcal: 47, protein: 0.9, carbs: 7.5, sugars: 4.5, fat: 1.4, satFat: 0.2, fibre: 0.6 },
    [['1 glass (250 ml)', 'cup', 1, 250], ['Coffee splash (100 ml)', 'serving', 1, 100]], true, '4066447123456'),
  item('hr-dmbio-tofu-dimljeni', 'dmBio Smoked Tofu', 'dmBio dimljeni tofu', 'legume',
    { kcal: 168, protein: 16.5, carbs: 1.8, fibre: 1.5, fat: 10.2, satFat: 1.6, fe: 2.8, ca: 180 },
    [['Half block (100 g)', 'serving', 1, 100], ['1 pack (200 g)', 'serving', 1, 200]], true),
  item('hr-dmbio-kikiriki', 'dmBio 100% Peanut Butter', 'dmBio kikiriki maslac 100%', 'nuts_seeds',
    { kcal: 615, protein: 27, carbs: 10, sugars: 4.5, fibre: 8.5, fat: 50, satFat: 8.5, fe: 2.1, zn: 3.0 },
    [['1 tbsp (16 g)', 'tbsp', 1, 16], ['1 tsp (6 g)', 'tsp', 1, 6]], true),
  item('hr-argeta-veggie', 'Argeta Veggie Spread (Chickpea / Pepper)', 'Argeta Veggie namaz (slanutak / paprika)', 'legume',
    { kcal: 235, protein: 6.2, carbs: 11.5, fibre: 3.4, fat: 18, satFat: 2.2 },
    [['1 tbsp (20 g)', 'tbsp', 1, 20], ['1 tin (95 g)', 'serving', 1, 95]], true),

  // ---- Croatian Everyday Meals, Coffee & Snacks ----
  item('hr-kava-mlijeko', 'Coffee with Milk (Café)', 'Kava s mlijekom (kafić)', 'beverage',
    { kcal: 32, protein: 1.7, carbs: 2.4, sugars: 2.4, fat: 1.6, ca: 60, caffeine: 35 },
    [['1 cup (180 ml)', 'cup', 1, 180], ['Large latte (280 ml)', 'cup', 1, 280]], false),
  item('hr-kava-zobeno', 'Oat Milk Latte (Café)', 'Kava sa zobenim mlijekom (oat latte)', 'beverage',
    { kcal: 38, protein: 0.7, carbs: 5.5, sugars: 3.2, fat: 1.4, caffeine: 30 },
    [['1 cup (220 ml)', 'cup', 1, 220], ['Large (300 ml)', 'cup', 1, 300]], true),
  item('hr-palacinke-linolada', 'Croatian Crepes with Chocolate Spread', 'Palačinke s Lino Ladom / Nutellom', 'other',
    { kcal: 285, protein: 6.8, carbs: 40, sugars: 18, fibre: 1.6, fat: 11, satFat: 3.8 },
    [['1 crepe (100 g)', 'piece', 1, 100], ['2 crepes (200 g)', 'piece', 2, 200]], false),
  item('hr-varivo-grah', 'Croatian Bean Stew (Vegetarian)', 'Varivo od graha (bez mesa)', 'legume',
    { kcal: 96, protein: 5.8, carbs: 14.5, fibre: 4.8, fat: 1.6, fe: 1.8 },
    [['1 bowl (350 g)', 'serving', 1, 350]], true),
  item('hr-varivo-leca', 'Lentil Stew (Varivo od leće)', 'Varivo od leće', 'legume',
    { kcal: 92, protein: 6.4, carbs: 13.8, fibre: 4.5, fat: 1.4, fe: 2.4 },
    [['1 bowl (350 g)', 'serving', 1, 350]], true),
  item('hr-ledo-njoki', 'Ledo Potato Gnocchi', 'Ledo njoki od krumpira', 'grain',
    { kcal: 162, protein: 3.8, carbs: 34, fibre: 1.8, fat: 0.8 },
    [['1 portion (200 g)', 'serving', 1, 200], ['Half pack (250 g)', 'serving', 1, 250]], true),
  item('hr-kras-dorina', 'Kraš Dorina Milk Chocolate', 'Kraš Dorina mliječna čokolada', 'other',
    { kcal: 542, protein: 7.2, carbs: 56, sugars: 54, fibre: 2.4, fat: 32, satFat: 19 },
    [['4 squares (20 g)', 'serving', 1, 20], ['1 bar (80 g)', 'serving', 1, 80]], false, '3850102310150'),
  item('hr-kras-petit', 'Kraš Petit Beurre Biscuits', 'Kraš Petit Beurre keks', 'grain',
    { kcal: 432, protein: 7.5, carbs: 75, sugars: 21, fibre: 2.5, fat: 11, satFat: 5.5 },
    [['4 biscuits (28 g)', 'serving', 1, 28], ['6 biscuits (42 g)', 'serving', 1, 42]], false, '3850102320012'),
  item('hr-zvijezda-majoneza', 'Zvijezda Delikates Mayonnaise', 'Zvijezda delikates majoneza', 'fat_oil',
    { kcal: 684, protein: 1.4, carbs: 2.8, sugars: 2.5, fat: 74, satFat: 8.5 },
    [['1 tbsp (15 g)', 'tbsp', 1, 15], ['1 tsp (5 g)', 'tsp', 1, 5]], false, '3850106001016'),
  item('hr-pumpkin-seed-oil', 'Pumpkin Seed Oil', 'Bučino ulje', 'fat_oil',
    { kcal: 884, protein: 0, carbs: 0, fat: 100, satFat: 18, vitE: 35, ala: 0.5 },
    [['1 tbsp (14 g)', 'tbsp', 1, 14], ['1 tsp (5 g)', 'tsp', 1, 5]], true),
];
