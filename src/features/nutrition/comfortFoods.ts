import i18n from '../../i18n';
import type { DateKey, MealSlot } from '../../lib/db/entities.ts';
import { getFood } from '../../lib/foods';
import { logFood } from './actions.ts';
import { entryFromFood, type Lang } from './foodEntry.ts';
import { timeKeyOf, type NewFoodEntry } from './diary.ts';

export interface ComfortPreset {
  id: string;
  foodId: string;
  name: { en: string; hr: string };
  portionLabel?: { en: string; hr: string };
  kcal: number;
  grams: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Everyday vegetarian comfort foods shown in the default suggested list when opening AddFoodSheet. */
export const COMFORT_FOOD_IDS: readonly string[] = [
  'c-mogador-dobra-zobena-kasa', // Mogador Dobra zobena kaša (65 g / 268 kcal)
  'c-jana-ice-tea-peach', // Jana Ice Tea Breskva (1 glass / 250 ml / 73 kcal)
  'c-merci-chocolates',   // Merci Chocolates (1 piece / 12.5 g / 70 kcal)
  'c-cappuccino-3in1',    // Cappuccino 3 in 1 (1 sachet / 18 g / 77 kcal)
  'c-fried-cheese',       // Fried cheese (breaded) / Pohani sir (~400 kcal portion)
  'u-169015',             // Mozzarella sticks
  'c-french-fries',       // French fries / Pomfrit
  'c-sweet-potato-fries', // Sweet potato fries / Pomfrit od batata
  'u-169027',             // Onion rings / Pohani kolutići luka
  'c-potato-croquettes',  // Potato croquettes / Kroketi od krumpira
  'u-167605',             // Hash browns / Popečci od krumpira
  'c-cheese-pizza',       // Cheese pizza (Margherita) / Pizza sa sirom
  'c-grilled-cheese',     // Grilled cheese / Tost sa sirom
  'c-cheese-burek',       // Cheese burek / Burek sa sirom
  'u-169770',             // Mac & cheese / Makaroni sa sirom
  'u-169035',             // Cheese quesadilla / Quesadilla sa sirom
  'u-170291',             // Nachos with cheese / Nachosi sa sirom
  'c-veggie-burger',      // Veggie burger
  'u-172455',             // Falafel
  'c-vindi-orange',       // Vindija Vindi Naranča sok (0.2 L)
  'c-vindi-apple',        // Vindija Vindi Jabuka sok (0.2 L)
  'c-vindi-strawberry',   // Vindija Vindi Jagoda sok (0.2 L)
  'c-vindi-peach',        // Vindija Vindi Breskva sok (0.2 L)
  'c-vindi-iso-sport',    // Vindija Iso Sport (0.2 L)
  'c-jogobella-strawberry', // Zott Jogobella Jagoda (150 g)
  'c-jogobella-forest-fruit', // Zott Jogobella Šumsko voće (150 g)
  'c-dukat-liquid-yogurt', // Dukat Tekući jogurt (180 g)
  'c-dukat-posni-sir',    // Dukat Posni svježi sir (150 g)
  'c-zagorski-strukli',   // Zagorski štrukli sa sirom
  'c-varazdinski-klipic', // Varaždinski klipić (50 g)
  'c-cokolino',           // Podravka Čokolino s mlijekom (230 g)
  'c-domacica-keks',      // Kraš Domaćica keks (38 g / 3 kom)
  'c-smoki',              // Smoki kikiriki flips (50 g)
  'c-sports-factory-protein-iced-coffee', // Sports Factory Protein Iced Coffee (30 g / 20g protein)
];

/** 1-tap quick logging presets for restaurant and comfort food favorites ("Ate out" sheet). */
export const COMFORT_PRESETS: readonly ComfortPreset[] = [
  {
    id: 'fried-cheese',
    foodId: 'c-fried-cheese',
    name: { en: 'Fried cheese', hr: 'Pohani sir' },
    portionLabel: { en: '1 portion (125 g)', hr: '1 porcija (125 g)' },
    kcal: 400,
    grams: 125,
    protein: 19,
    carbs: 26,
    fat: 24,
  },
  {
    id: 'mozzarella-sticks',
    foodId: 'u-169015',
    name: { en: 'Mozzarella sticks', hr: 'Mozzarella štapići' },
    portionLabel: { en: '5 sticks (155 g)', hr: '5 komada (155 g)' },
    kcal: 500,
    grams: 155,
    protein: 23,
    carbs: 39,
    fat: 28,
  },
  {
    id: 'french-fries',
    foodId: 'c-french-fries',
    name: { en: 'French fries', hr: 'Pomfrit' },
    portionLabel: { en: 'Medium portion (125 g)', hr: 'Srednja porcija (125 g)' },
    kcal: 360,
    grams: 125,
    protein: 4,
    carbs: 47,
    fat: 18,
  },
  {
    id: 'sweet-potato-fries',
    foodId: 'c-sweet-potato-fries',
    name: { en: 'Sweet potato fries', hr: 'Pomfrit od batata' },
    portionLabel: { en: '1 portion (150 g)', hr: '1 porcija (150 g)' },
    kcal: 290,
    grams: 150,
    protein: 3,
    carbs: 49,
    fat: 10,
  },
  {
    id: 'onion-rings',
    foodId: 'u-169027',
    name: { en: 'Onion rings', hr: 'Pohani kolutići luka' },
    portionLabel: { en: '1 portion (120 g)', hr: '1 porcija (120 g)' },
    kcal: 380,
    grams: 120,
    protein: 5,
    carbs: 45,
    fat: 20,
  },
  {
    id: 'potato-croquettes',
    foodId: 'c-potato-croquettes',
    name: { en: 'Potato croquettes / Hash browns', hr: 'Kroketi od krumpira / Popečci' },
    portionLabel: { en: '1 portion (140 g)', hr: '1 porcija (140 g)' },
    kcal: 300,
    grams: 140,
    protein: 4,
    carbs: 36,
    fat: 15,
  },
  {
    id: 'cheese-pizza',
    foodId: 'c-cheese-pizza',
    name: { en: 'Cheese pizza (Margherita)', hr: 'Pizza sa sirom (Margherita)' },
    portionLabel: { en: '1 small pizza / 2 slices (250 g)', hr: '1 manja pizza / 2 trokuta (250 g)' },
    kcal: 670,
    grams: 250,
    protein: 26,
    carbs: 73,
    fat: 31,
  },
  {
    id: 'grilled-cheese',
    foodId: 'c-grilled-cheese',
    name: { en: 'Grilled cheese / toastie', hr: 'Tost sa sirom' },
    portionLabel: { en: '1 sandwich (120 g)', hr: '1 topli sendvič (120 g)' },
    kcal: 410,
    grams: 120,
    protein: 16,
    carbs: 39,
    fat: 21,
  },
  {
    id: 'cheese-burek',
    foodId: 'c-cheese-burek',
    name: { en: 'Cheese burek (pastry)', hr: 'Burek sa sirom' },
    portionLabel: { en: '1 piece / triangle (150 g)', hr: '1 komad / trokut (150 g)' },
    kcal: 435,
    grams: 150,
    protein: 16,
    carbs: 42,
    fat: 23,
  },
  {
    id: 'mac-and-cheese',
    foodId: 'u-169770',
    name: { en: 'Mac & cheese', hr: 'Makaroni sa sirom' },
    portionLabel: { en: '1 serving (200 g)', hr: '1 porcija (200 g)' },
    kcal: 330,
    grams: 200,
    protein: 13,
    carbs: 46,
    fat: 10,
  },
  {
    id: 'cheese-quesadilla',
    foodId: 'u-169035',
    name: { en: 'Cheese quesadilla', hr: 'Quesadilla sa sirom' },
    portionLabel: { en: '1 quesadilla (190 g)', hr: '1 quesadilla (190 g)' },
    kcal: 700,
    grams: 190,
    protein: 30,
    carbs: 46,
    fat: 44,
  },
  {
    id: 'nachos',
    foodId: 'u-170291',
    name: { en: 'Nachos with cheese', hr: 'Nachosi sa sirom' },
    portionLabel: { en: '1 portion (110 g)', hr: '1 porcija (110 g)' },
    kcal: 380,
    grams: 110,
    protein: 5,
    carbs: 38,
    fat: 24,
  },
  {
    id: 'veggie-burger',
    foodId: 'c-veggie-burger',
    name: { en: 'Veggie burger', hr: 'Veggie burger' },
    portionLabel: { en: '1 burger in bun (200 g)', hr: '1 burger u pecivu (200 g)' },
    kcal: 420,
    grams: 200,
    protein: 27,
    carbs: 44,
    fat: 16,
  },
  {
    id: 'falafel',
    foodId: 'u-172455',
    name: { en: 'Falafel', hr: 'Falafel' },
    portionLabel: { en: '1 portion (5 patties, 100 g)', hr: '1 porcija (5 komada, 100 g)' },
    kcal: 333,
    grams: 100,
    protein: 13,
    carbs: 32,
    fat: 18,
  },
  {
    id: 'vindi-orange',
    foodId: 'c-vindi-orange',
    name: { en: 'Vindi Orange juice', hr: 'Vindi Naranča sok' },
    portionLabel: { en: '1 tetra pak (200 ml)', hr: '1 tetra pak (200 ml)' },
    kcal: 88,
    grams: 200,
    protein: 1.4,
    carbs: 20.4,
    fat: 0.2,
  },
  {
    id: 'vindi-apple',
    foodId: 'c-vindi-apple',
    name: { en: 'Vindi Apple juice', hr: 'Vindi Jabuka sok' },
    portionLabel: { en: '1 tetra pak (200 ml)', hr: '1 tetra pak (200 ml)' },
    kcal: 90,
    grams: 200,
    protein: 0.4,
    carbs: 21.6,
    fat: 0.2,
  },
  {
    id: 'vindi-strawberry',
    foodId: 'c-vindi-strawberry',
    name: { en: 'Vindi Strawberry juice', hr: 'Vindi Jagoda sok' },
    portionLabel: { en: '1 tetra pak (200 ml)', hr: '1 tetra pak (200 ml)' },
    kcal: 96,
    grams: 200,
    protein: 0.6,
    carbs: 23,
    fat: 0.2,
  },
  {
    id: 'vindi-peach',
    foodId: 'c-vindi-peach',
    name: { en: 'Vindi Peach juice', hr: 'Vindi Breskva sok' },
    portionLabel: { en: '1 tetra pak (200 ml)', hr: '1 tetra pak (200 ml)' },
    kcal: 94,
    grams: 200,
    protein: 0.8,
    carbs: 22.4,
    fat: 0.2,
  },
  {
    id: 'vindi-iso-sport',
    foodId: 'c-vindi-iso-sport',
    name: { en: 'Vindija Iso Sport', hr: 'Vindija Iso Sport' },
    portionLabel: { en: '1 tetra pak (200 ml)', hr: '1 tetra pak (200 ml)' },
    kcal: 56,
    grams: 200,
    protein: 0,
    carbs: 13.6,
    fat: 0,
  },
  {
    id: 'jogobella-strawberry',
    foodId: 'c-jogobella-strawberry',
    name: { en: 'Jogobella Strawberry', hr: 'Jogobella Jagoda' },
    portionLabel: { en: '1 cup (150 g)', hr: '1 čašica (150 g)' },
    kcal: 143,
    grams: 150,
    protein: 5.3,
    carbs: 21.8,
    fat: 3.8,
  },
  {
    id: 'cokolino',
    foodId: 'c-cokolino',
    name: { en: 'Čokolino with milk', hr: 'Čokolino s mlijekom' },
    portionLabel: { en: '1 bowl (230 g)', hr: '1 porcija (230 g)' },
    kcal: 242,
    grams: 230,
    protein: 8.7,
    carbs: 38.0,
    fat: 5.8,
  },
  {
    id: 'zagorski-strukli',
    foodId: 'c-zagorski-strukli',
    name: { en: 'Zagorski štrukli', hr: 'Zagorski štrukli sa sirom' },
    portionLabel: { en: '1 štrukalj (150 g)', hr: '1 štrukalj (150 g)' },
    kcal: 315,
    grams: 150,
    protein: 11.3,
    carbs: 36.0,
    fat: 14.3,
  },
  {
    id: 'domacica-keks',
    foodId: 'c-domacica-keks',
    name: { en: 'Domaćica biscuits', hr: 'Domaćica keks' },
    portionLabel: { en: '3 biscuits (38 g)', hr: '3 keksa (38 g)' },
    kcal: 184,
    grams: 38,
    protein: 2.3,
    carbs: 25.1,
    fat: 8.2,
  },
  {
    id: 'dukat-liquid-yogurt',
    foodId: 'c-dukat-liquid-yogurt',
    name: { en: 'Dukat Liquid yogurt 2.8%', hr: 'Dukat Tekući jogurt 2.8%' },
    portionLabel: { en: '1 cup (180 g)', hr: '1 čašica (180 g)' },
    kcal: 103,
    grams: 180,
    protein: 5.8,
    carbs: 8.1,
    fat: 5.0,
  },
  {
    id: 'sports-factory-protein-iced-coffee',
    foodId: 'c-sports-factory-protein-iced-coffee',
    name: { en: 'Sports Factory Protein Iced Coffee', hr: 'Sports Factory Protein Iced Coffee' },
    portionLabel: { en: '1 scoop (30 g) · 20g protein', hr: '1 mjerica (30 g) · 20g proteina' },
    kcal: 105,
    grams: 30,
    protein: 20.0,
    carbs: 3.5,
    fat: 1.2,
  },
  {
    id: 'mogador-zobena-kasa',
    foodId: 'c-mogador-dobra-zobena-kasa',
    name: { en: 'Mogador Dobra zobena kaša', hr: 'Mogador Dobra zobena kaša' },
    portionLabel: { en: '1 sachet (65 g) · 268 kcal', hr: '1 vrećica (65 g) · 268 kcal' },
    kcal: 268,
    grams: 65,
    protein: 5.2,
    carbs: 42.0,
    fat: 7.8,
  },
  {
    id: 'jana-ice-tea-peach',
    foodId: 'c-jana-ice-tea-peach',
    name: { en: 'Jana Ice Tea Peach', hr: 'Jana Ice Tea Breskva' },
    portionLabel: { en: '1 glass (250 ml) · 73 kcal', hr: '1 čaša (250 ml) · 73 kcal' },
    kcal: 73,
    grams: 250,
    protein: 0,
    carbs: 18,
    fat: 0,
  },
  {
    id: 'merci-chocolates',
    foodId: 'c-merci-chocolates',
    name: { en: 'Merci Chocolates', hr: 'Merci čokoladice' },
    portionLabel: { en: '1 piece (12.5 g) · 70 kcal', hr: '1 komad (12.5 g) · 70 kcal' },
    kcal: 70,
    grams: 12.5,
    protein: 0.9,
    carbs: 6.2,
    fat: 4.5,
  },
  {
    id: 'cappuccino-3in1',
    foodId: 'c-cappuccino-3in1',
    name: { en: 'Cappuccino 3 in 1', hr: 'Cappuccino 3 u 1' },
    portionLabel: { en: '1 sachet (18 g) · 77 kcal', hr: '1 vrećica (18 g) · 77 kcal' },
    kcal: 77,
    grams: 18,
    protein: 0.5,
    carbs: 13.7,
    fat: 2.2,
  },
];

/** 1-tap logging for comfort presets. */
export async function logComfortPreset(
  preset: ComfortPreset,
  meal: MealSlot,
  date: DateKey,
  lang: Lang,
): Promise<void> {
  const food = await getFood(preset.foodId);
  const name = lang === 'hr' ? preset.name.hr : preset.name.en;
  const portionLabel = lang === 'hr' ? preset.portionLabel?.hr : preset.portionLabel?.en;

  if (food) {
    await logFood(
      entryFromFood(food, preset.grams, meal, date, timeKeyOf(), name, portionLabel, 'eating-out'),
      i18n.t('food.added', { name }),
    );
  } else {
    const entry: NewFoodEntry = {
      date,
      time: timeKeyOf(),
      meal,
      name,
      grams: preset.grams,
      portionLabel,
      source: 'eating-out',
      kcal: preset.kcal,
      nutrients: {
        kcal: preset.kcal,
        protein: preset.protein,
        carbs: preset.carbs,
        fat: preset.fat,
      },
      foodRef: { kind: 'food', id: preset.foodId },
    };
    await logFood(entry, i18n.t('food.added', { name }));
  }
}
