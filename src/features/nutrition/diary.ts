import { addDays, format, parseISO } from 'date-fns';
import type { DateKey, EatOutSize, EatingOut, FoodLogEntry, FoodNutrients, MealSlot } from '../../lib/db/entities.ts';
import { NUTRIENT_KEYS, type NutrientKey } from '../../lib/foods/types.ts';

export const MEALS: readonly MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const SUGGESTION_DAYS = 14;
export const MAX_SUGGESTIONS = 3;

export const dayKeyOf = (d = new Date()): DateKey => format(d, 'yyyy-MM-dd');
export const timeKeyOf = (d = new Date()): string => format(d, 'HH:mm');
export const shiftDay = (day: DateKey, n: number): DateKey => format(addDays(parseISO(day), n), 'yyyy-MM-dd');

/** Smart default meal slot for the time of day. */
export function mealForHour(hour: number): MealSlot {
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 15 && hour < 18) return 'snack';
  if (hour >= 18 && hour < 22) return 'dinner';
  return 'snack';
}

type Ref = FoodLogEntry['foodRef'];
/** Identity of "the same food": DB/recipe id, or the name for custom foods. Eating-out has none. */
export function refKey(e: Pick<FoodLogEntry, 'foodRef' | 'name' | 'source'>): string | null {
  if (e.source === 'eating-out') return null;
  const r: Ref = e.foodRef;
  if (r && r.kind !== 'custom') return `${r.kind}:${r.id}`;
  return `custom:${e.name.trim().toLowerCase()}`;
}

/* ---------- suggestions ---------- */
export interface Suggestion {
  key: string; name: string; foodRef: FoodLogEntry['foodRef']; grams: number; unit?: 'piece'; pieces?: number; servings?: number; portionLabel?: string;
  nutrients: FoodNutrients; /** how many different days in the window */ days: number; lastDate: DateKey;
}

/**
 * Her most frequent items for this meal slot over the last `SUGGESTION_DAYS` days (frequency = distinct days),
 * ties: most recent first, then name. The usual portion is the one from the most recent time. Items already
 * logged in this slot today (`exclude`) are left out.
 */
export function rankSuggestions(entries: FoodLogEntry[], meal: MealSlot, today: DateKey, exclude: ReadonlySet<string> = new Set(), limit = MAX_SUGGESTIONS): Suggestion[] {
  const from = shiftDay(today, -SUGGESTION_DAYS);
  const groups = new Map<string, { days: Set<DateKey>; latest: FoodLogEntry }>();
  for (const e of entries) {
    if (e.deletedAt || e.meal !== meal || e.date < from || e.date >= today) continue;
    const key = refKey(e);
    if (!key || !(e.grams > 0)) continue;
    const g = groups.get(key) ?? { days: new Set<DateKey>(), latest: e };
    g.days.add(e.date);
    if (e.date > g.latest.date || (e.date === g.latest.date && (e.time ?? '') > (g.latest.time ?? ''))) g.latest = e;
    groups.set(key, g);
  }
  return [...groups.entries()]
    .filter(([key]) => !exclude.has(key))
    .map(([key, g]): Suggestion => ({
      key, name: g.latest.name, foodRef: g.latest.foodRef, grams: g.latest.grams, unit: g.latest.unit, pieces: g.latest.pieces, servings: g.latest.servings, portionLabel: g.latest.portionLabel,
      nutrients: g.latest.nutrients, days: g.days.size, lastDate: g.latest.date,
    }))
    .sort((a, b) => b.days - a.days || b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Scale an absolute-amount snapshot from `from` grams to `to` grams (null stays null). */
export function scaleNutrients(n: FoodNutrients, from: number, to: number): FoodNutrients {
  const f = from > 0 ? to / from : 0;
  const out: FoodNutrients = {};
  for (const [k, v] of Object.entries(n)) out[k] = v == null ? null : Math.round(v * f * 1000) / 1000;
  return out;
}

export type NewFoodEntry = Omit<FoodLogEntry, 'id' | 'createdAt' | 'updatedAt'>;

/** Copies of yesterday's items for one meal slot, dated today (snapshots are reused, so history never shifts). */
export function sameAsYesterday(yesterday: FoodLogEntry[], meal: MealSlot, date: DateKey, time: string): NewFoodEntry[] {
  return yesterday
    .filter((e) => !e.deletedAt && e.meal === meal)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt))
    .map((e): NewFoodEntry => ({
      date, time, meal, foodRef: e.foodRef, name: e.name, grams: e.grams, unit: e.unit, pieces: e.pieces, servings: e.servings, portionLabel: e.portionLabel,
      nutrients: e.nutrients, kcal: e.kcal, source: 'repeat', eatingOut: e.eatingOut, quick: e.quick,
    }));
}

/** Meal a past day's quick log offers: the first of breakfast/lunch/dinner with nothing logged yet, else snack. */
export function mealForDay(entries: Pick<FoodLogEntry, 'meal' | 'deletedAt'>[]): MealSlot {
  return (['breakfast', 'lunch', 'dinner'] as const).find((m) => !entries.some((e) => !e.deletedAt && e.meal === m)) ?? 'snack';
}

/** One-tap log of a suggestion with its usual portion. */
export function entryFromSuggestion(s: Suggestion, meal: MealSlot, date: DateKey, time: string, source: FoodLogEntry['source'] = 'repeat'): NewFoodEntry {
  return {
    date, time, meal, foodRef: s.foodRef, name: s.name, grams: s.grams, unit: s.unit, pieces: s.pieces, servings: s.servings, portionLabel: s.portionLabel,
    nutrients: s.nutrients, kcal: s.nutrients.kcal ?? 0, source,
  };
}

/* ---------- totals ---------- */
export interface DayTotals {
  totals: Record<NutrientKey, number | null>;
  /** Entries that lacked a value for the nutrient (shown as "incomplete"). */
  unknownCount: Record<NutrientKey, number>;
  entries: number;
  /** Ate-out entries (energy and macros are estimates; micronutrients unknown, not counted as "incomplete"). */
  estimated: number;
}

/** Sum the per-entry snapshots. Unknown (null or missing) values are never counted as 0; a total is null only when no entry knew it. */
export function dayTotals(entries: FoodLogEntry[]): DayTotals {
  const totals = {} as Record<NutrientKey, number | null>;
  const unknownCount = {} as Record<NutrientKey, number>;
  for (const k of NUTRIENT_KEYS) { totals[k] = null; unknownCount[k] = 0; }
  let n = 0; let estimated = 0;
  for (const e of entries) {
    if (e.deletedAt) continue;
    n++;
    const est = e.source === 'eating-out';
    if (est) estimated++;
    for (const k of NUTRIENT_KEYS) {
      const v = e.nutrients?.[k];
      if (v == null) { if (!est) unknownCount[k]++; continue; }
      totals[k] = (totals[k] ?? 0) + v;
    }
  }
  for (const k of NUTRIENT_KEYS) if (totals[k] != null) totals[k] = Math.round((totals[k] as number) * 100) / 100;
  return { totals, unknownCount, entries: n, estimated };
}

/* ---------- eating out ---------- */
export const EAT_OUT_SIZES: readonly EatOutSize[] = ['S', 'M', 'L'];
/** Stored entries from when a "Light" (XS) size existed are read as S. */
export const readEatOutSize = (size?: string): EatOutSize | undefined => (size === 'XS' ? 'S' : size as EatOutSize | undefined);
/**
 * Energy ranges (kcal) for a restaurant meal by size.
 * Lunch/dinner are derived from Urban et al. 2016, J Acad Nutr Diet 116(4) (PubMed 26803805): 364 measured non-chain restaurant
 * meals averaged 1,205 kcal, SD 465. Small = mean-1SD..mean-0.5SD, Medium = mean+-0.5SD, Large = mean+0.5SD..mean+1SD, rounded to 25.
 * US data; Croatian portions are often smaller, which the "Why?" says. Breakfast and snack are NOT covered by that study:
 * those ranges are WellBee rules of thumb (see docs/food-sources.md).
 */
export const URBAN_2016 = { meanKcal: 1205, sdKcal: 465, meals: 364 } as const;
const r25 = (n: number) => Math.round(n / 25) * 25;
const { meanKcal: M0, sdKcal: SD } = URBAN_2016;
const MAIN: Record<EatOutSize, [number, number]> = {
  S: [r25(M0 - SD), r25(M0 - SD / 2)], M: [r25(M0 - SD / 2), r25(M0 + SD / 2)], L: [r25(M0 + SD / 2), r25(M0 + SD)],
};
export const EAT_OUT_SOURCED: Record<MealSlot, boolean> = { breakfast: false, lunch: true, dinner: true, snack: false };
const OUT_KCAL: Record<MealSlot, Record<EatOutSize, [number, number]>> = {
  breakfast: { S: [250, 400], M: [400, 600], L: [600, 850] },
  lunch: MAIN,
  dinner: MAIN,
  snack: { S: [100, 200], M: [200, 350], L: [350, 550] },
};
/** Share of energy: protein 12-20 %, carbs 40-55 %, fat 25-40 % (typical mixed meal). Atwater 4/4/9 kcal per g. */
const SHARE = { protein: [0.12, 0.2, 4], carbs: [0.4, 0.55, 4], fat: [0.25, 0.4, 9] } as const;
const r5 = (n: number) => Math.round(n / 5) * 5;

export function eatingOutEstimate(meal: MealSlot, size: EatOutSize): EatingOut {
  const kcal = OUT_KCAL[meal][size];
  const range = (k: keyof typeof SHARE): [number, number] => {
    const [lo, hi, per] = SHARE[k];
    return [r5((kcal[0] * lo) / per), r5((kcal[1] * hi) / per)];
  };
  return { size, kcal: [...kcal], protein: range('protein'), carbs: range('carbs'), fat: range('fat') };
}

const mid = ([a, b]: [number, number]) => Math.round((a + b) / 2);

export function eatingOutEntry(meal: MealSlot, size: EatOutSize, date: DateKey, time: string, name: string): NewFoodEntry {
  const est = eatingOutEstimate(meal, size);
  return {
    date, time, meal, name, grams: 0, source: 'eating-out', eatingOut: est, kcal: mid(est.kcal),
    // Only energy and macros are estimated; everything else stays unknown.
    nutrients: { kcal: mid(est.kcal), protein: mid(est.protein), carbs: mid(est.carbs), fat: mid(est.fat) },
  };
}

/** Drop balanced "(...)" parts, and an unbalanced trailing "(" onwards. */
const stripBrackets = (n: string) => n.replace(/\s*\([^()]*\)/g, '').replace(/\s*\([^)]*$/, '').replace(/\s*\)/g, '');

const SERVICE_PREFIX = /^(?:Restaurant(?:\s*,\s*(?:family style|mexican|latino))?|Fast foods)\s*,\s*/i;
const CLUMSY_SUFFIXES = /,\s*(?:restaurant|family style|home-prepared|prepared|unprepared|ready-to-serve|canned entree|all types|frozen(?:\s+as packaged)?|heated in oven|pan-fried in canola oil|par fried|salt added in processing|without salt|restoranski|domaći|pripremljen[aoi]?|nepripremljen[aoi]?|smrznut[aoi]?|pržen[aoi]?|pečen[aoi]?|u pećnici|na tavi|sa soli|bez soli)\b/gi;
const capFirst = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);

/** Short label for USDA-style names: drops brackets, keeps the first part, plus the second when the pair stays short ("Chickpeas, canned"). */
export function shortName(name: string): string {
  const cleaned = stripBrackets(name).replace(CLUMSY_SUFFIXES, '').trim();
  const base = cleaned.replace(SERVICE_PREFIX, '');
  const normalized = base !== cleaned ? capFirst(base) : cleaned;

  // Comfort foods: direct clean everyday names
  if (/^fried mozzarella sticks\b/i.test(normalized)) return 'Fried mozzarella sticks';
  if (/^Pohani sir\s*(?:\(mozzarella štapići\))?,\s*prženi/i.test(name)) return 'Pohani sir (mozzarella štapići)';
  if (/^Fried cheese\s*(?:\(breaded\))?/i.test(normalized)) return 'Fried cheese';
  if (/^Pohani sir\b/i.test(name)) return 'Pohani sir';
  if (/^Sweet Potatoes,\s*(?:french fried|crosscut)\b/i.test(normalized)) return 'Sweet potato fries';
  if (/^Pomfrit od batata\b/i.test(name)) return 'Pomfrit od batata';
  if (/^potato(?:es)?\s*,\s*(?:frozen\s*,\s*)?french fried\b/i.test(normalized) || /^french fries\b/i.test(normalized)) return 'French fries';
  if (/^Pomfrit\b/i.test(name)) return 'Pomfrit';
  if (/^onion rings\b/i.test(normalized)) return 'Onion rings';
  if (/^Pohani kolutići luka\b/i.test(name)) return 'Pohani kolutići luka';
  if (/^potato(?:es)?\s*,\s*hash browns?\b/i.test(normalized) || /^hash browns?\b/i.test(normalized)) return 'Hash browns';
  if (/^Popečci od (?:ribanog )?krumpira\b/i.test(name)) return 'Popečci od krumpira';
  if (/^Potato croquettes\b/i.test(normalized)) return 'Potato croquettes';
  if (/^Kroketi od krumpira\b/i.test(name)) return 'Kroketi od krumpira';
  if (/^Pizza,\s*cheese topping\b/i.test(normalized)) return 'Cheese pizza';
  if (/^Pizza sa sirom\b/i.test(name)) return 'Pizza sa sirom';
  if (/^Grilled cheese(?:\s+sandwich)?\b/i.test(normalized)) return 'Grilled cheese';
  if (/^Tost sa sirom\b/i.test(name)) return 'Tost sa sirom';
  if (/^Cheese burek\b/i.test(normalized)) return 'Cheese burek';
  if (/^Burek sa sirom\b/i.test(name)) return 'Burek sa sirom';
  if (/^Macaroni and cheese\b/i.test(normalized)) return 'Mac & cheese';
  if (/^Makaroni sa sirom\b/i.test(name)) return 'Makaroni sa sirom';
  if (/^cheese quesadilla\b/i.test(normalized)) return 'Cheese quesadilla';
  if (/^Quesadilla sa sirom\b/i.test(name)) return 'Quesadilla sa sirom';
  if (/^nachos,\s*with cheese\b/i.test(normalized) || /^nachos with cheese\b/i.test(normalized)) return 'Nachos with cheese';
  if (/^Nachosi sa sirom\b/i.test(name)) return 'Nachosi sa sirom';
  if (/^Veggie burgers?(?:\s+or\s+soyburgers?)?\b/i.test(normalized)) return 'Veggie burger';
  if (/^Veggie burgeri(?:\s+ili\s+sojini burgeri)?\b/i.test(name)) return 'Veggie burger';
  if (/^Falafel\b/i.test(normalized)) return 'Falafel';
  if (/^eggs?\s*,\s*scrambled\b/i.test(normalized)) return 'Scrambled eggs';
  if (/^Kajgana\b/i.test(name)) return 'Kajgana';

  const parts = normalized.split(',').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return name;
  // USDA "Yogurt, Greek" reads as the everyday "Greek yogurt".
  if (parts.length > 1 && /^greek$/i.test(parts[1])) return `Greek ${parts[0].toLocaleLowerCase()}`;
  const two = parts.length > 1 ? `${parts[0]}, ${parts[1]}` : parts[0];
  const out = two.length <= 24 ? two : parts[0];
  return out.length >= 3 ? out : name;
}

const cap = (w: string) => (w ? w[0].toLocaleUpperCase() + w.slice(1) : w);
/** Open Food Facts names are user-typed and often lowercase: "zobelix (delicia)" -> "Zobelix (Delicia)" (first letter, and the brand in brackets). */
export function tidyProductName(name: string): string {
  const t = name.trim().replace(/\s+/g, ' ');
  return cap(t).replace(/\(([^)]*)\)/g, (_m, inner: string) => `(${inner.split(' ').map(cap).join(' ')})`);
}

/** The name to show everywhere (meals, search rows, portion title). Products keep their brand; database foods are shortened. The full name stays in the edit sheet. */
export const displayName = (name: string, foodId?: string): string => ((foodId?.startsWith('off-') || foodId?.startsWith('bc-')) ? tidyProductName(name) : shortName(name));
