import type { MealSlot } from '../../lib/db/entities.ts';
import { getFood } from '../../lib/foods';
import { entryFromFood, foodName, type Lang } from './foodEntry.ts';
import { pieceInfo } from './pieces.ts';
import type { NewFoodEntry } from './diary.ts';

/** Starter ideas for a brand-new diary: plain staples from the bundled DB with a normal portion (grams). Shown as "Ideas to start with". */
interface Staple { id: string; grams: number; en: string; hr: string }
const OATS = { id: 'u-2346396', grams: 40, en: 'Oats', hr: 'Zobene pahuljice' };
const YOGURT = { id: 'u-330137', grams: 156, en: 'Greek yogurt', hr: 'Grčki jogurt' };
const BANANA = { id: 'u-1105314', grams: 115, en: 'Banana', hr: 'Banana' };
const BREAD = { id: 'u-335240', grams: 64, en: 'Wholemeal bread', hr: 'Integralni kruh' };
const HUMMUS = { id: 'u-321358', grams: 34, en: 'Hummus', hr: 'Humus' };
const CHICKPEAS = { id: 'u-2644288', grams: 120, en: 'Chickpeas', hr: 'Slanutak' };
const SPINACH = { id: 'u-1999633', grams: 80, en: 'Spinach', hr: 'Špinat' };
const RICE = { id: 'u-2512380', grams: 60, en: 'Brown rice', hr: 'Smeđa riža' };
const APPLE = { id: 'u-1750341', grams: 180, en: 'Apple', hr: 'Jabuka' };
const WALNUTS = { id: 'u-2346394', grams: 30, en: 'Walnuts', hr: 'Orasi' };
export const STAPLES: Record<MealSlot, Staple[]> = {
  breakfast: [OATS, YOGURT, BANANA],
  lunch: [BREAD, HUMMUS, CHICKPEAS],
  dinner: [CHICKPEAS, SPINACH, RICE],
  snack: [APPLE, WALNUTS, BANANA],
};

export interface StapleIdea { key: string; name: string; grams: number; pieces?: number; entry: (date: string, time: string) => NewFoodEntry }

const memo = new Map<string, StapleIdea[]>();
/** The ideas if they were read before (WarmRunner reads them while idle), so the diary's quick card draws complete in its first frame. */
export const cachedStapleIdeas = (meal: MealSlot, lang: Lang): StapleIdea[] | undefined => memo.get(`${meal}|${lang}`);

export async function stapleIdeas(meal: MealSlot, lang: Lang): Promise<StapleIdea[]> {
  const hit = memo.get(`${meal}|${lang}`);
  if (hit) return hit;
  const out: StapleIdea[] = [];
  for (const s of STAPLES[meal]) {
    const food = await getFood(s.id);
    if (!food) continue;
    const name = lang === 'hr' ? s.hr : s.en; // short friendly chip label; the logged entry keeps the full database name
    const info = pieceInfo(food);
    const pieces = info?.counted ? Math.max(1, Math.round(s.grams / info.grams)) : undefined;
    const grams = pieces && info ? Math.round(pieces * info.grams * 10) / 10 : s.grams;
    out.push({ key: `food:${food.id}`, name, grams, pieces, entry: (date, time) => entryFromFood(food, grams, meal, date, time, foodName(food, lang), undefined, 'manual', pieces) });
  }
  memo.set(`${meal}|${lang}`, out);
  return out;
}
