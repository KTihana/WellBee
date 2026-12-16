import type { DateKey, FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import type { NewFoodEntry } from './diary.ts';

/** "Just calories": an energy number (required) with an optional name and protein / carbs / fat in grams. Saved as a foodLog entry flagged `quick`. */
export interface QuickInput { kcal: number; name?: string; protein?: number | null; carbs?: number | null; fat?: number | null }
export const QUICK_KCAL_MAX = 5000;
export const QUICK_G_MAX = 1000;
export const QUICK_NAME_MAX = 60;
export const QUICK_RECENTS = 4;

const gram = (v: number | null | undefined): number | undefined => (v != null && Number.isFinite(v) && v >= 0 && v <= QUICK_G_MAX ? Math.round(v * 10) / 10 : undefined);

/** Whether the typed values can be saved: kcal 1 to 5,000, grams (when given) 0 to 1,000. */
export function quickValid(q: QuickInput): boolean {
  if (!(Number.isFinite(q.kcal) && q.kcal >= 1 && q.kcal <= QUICK_KCAL_MAX)) return false;
  return ([q.protein, q.carbs, q.fat] as (number | null | undefined)[]).every((g) => g == null || (Number.isFinite(g) && g >= 0 && g <= QUICK_G_MAX));
}

/** Nutrient snapshot: energy always; a macro only when she gave it (unknown stays unknown, never 0). */
function quickNutrients(q: QuickInput): FoodLogEntry['nutrients'] {
  const n: FoodLogEntry['nutrients'] = { kcal: Math.round(q.kcal) };
  const p = gram(q.protein), c = gram(q.carbs), f = gram(q.fat);
  if (p != null) n.protein = p;
  if (c != null) n.carbs = c;
  if (f != null) n.fat = f;
  return n;
}
const cleanName = (name: string | undefined, fallback: string) => (name ?? '').trim().slice(0, QUICK_NAME_MAX) || fallback;

export function quickEntry(q: QuickInput, meal: MealSlot, date: DateKey, time: string, fallbackName: string, source: FoodLogEntry['source'] = 'manual'): NewFoodEntry {
  return { date, time, meal, foodRef: { kind: 'custom' }, name: cleanName(q.name, fallbackName), grams: 0, nutrients: quickNutrients(q), kcal: Math.round(q.kcal), source, quick: true };
}

/** What the edit sheet saves for a quick entry: name, energy and macros (a cleared macro becomes unknown again). */
export function quickPatch(e: FoodLogEntry, q: QuickInput, v: { meal: FoodLogEntry['meal']; time?: string; date: string }, fallbackName: string, extraNutrients?: FoodLogEntry['nutrients']): Partial<FoodLogEntry> {
  const base = quickNutrients(q);
  if (extraNutrients) {
    for (const [k, val] of Object.entries(extraNutrients)) {
      if (k === 'kcal' || k === 'protein' || k === 'carbs' || k === 'fat') continue;
      if (val != null && Number.isFinite(val) && val > 0) base[k] = val;
    }
  }
  return { meal: v.meal, time: v.time || undefined, date: v.date || e.date, name: cleanName(q.name, fallbackName), nutrients: base, kcal: Math.round(q.kcal) };
}

const sig = (e: FoodLogEntry) => [e.name.trim().toLowerCase(), Math.round(e.kcal), e.nutrients?.protein ?? '', e.nutrients?.carbs ?? '', e.nutrients?.fat ?? ''].join('|');

/** Her latest distinct quick adds (same name, kcal and macros counted once), newest first: the one-tap repeats. */
export function quickRecents(entries: readonly FoodLogEntry[], limit = QUICK_RECENTS): FoodLogEntry[] {
  const seen = new Set<string>();
  const out: FoodLogEntry[] = [];
  for (const e of [...entries].filter((x) => x.quick && !x.deletedAt).sort((a, b) => (b.date + (b.time ?? '') + b.createdAt).localeCompare(a.date + (a.time ?? '') + a.createdAt))) {
    const k = sig(e);
    if (seen.has(k)) continue;
    seen.add(k); out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

/** The same quick add again, in another meal / day. */
export function quickRepeat(e: FoodLogEntry, meal: MealSlot, date: DateKey, time: string): NewFoodEntry {
  return { date, time, meal, foodRef: { kind: 'custom' }, name: e.name, grams: 0, nutrients: { ...e.nutrients }, kcal: e.kcal, source: 'repeat', quick: true };
}
