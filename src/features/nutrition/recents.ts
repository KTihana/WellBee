import type { DateKey, FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import { refKey, type NewFoodEntry } from './diary.ts';
import { movePatch } from './entryEdit.ts';

export const MAX_RECENTS = 8;

/** What "the same food again" means for any kind of entry: database food, recipe, custom food, ate-out size, or a Just calories number. */
export function recentKey(e: FoodLogEntry): string | null {
  if (e.deletedAt) return null;
  if (e.source === 'eating-out') return `out:${e.eatingOut?.size ?? 'M'}`;
  if (e.quick) return `quick:${[e.name.trim().toLowerCase(), Math.round(e.kcal), e.nutrients?.protein ?? '', e.nutrients?.carbs ?? '', e.nutrients?.fat ?? ''].join('|')}`;
  if (!(e.grams > 0)) return null;
  return refKey(e);
}

export interface RecentChoice {
  key: string;
  /** the entry to repeat: the latest one in this meal, else the latest anywhere (its amount is "the amount last used") */
  entry: FoodLogEntry;
  days: number; lastDate: DateKey;
  /** logged in this meal before */
  inMeal: boolean;
}

const stamp = (e: FoodLogEntry) => `${e.date}${e.time ?? ''}${e.createdAt}`;

/**
 * The empty (or matching) search's recents, from the entries of the last days: every kind of entry, one row per food.
 * Ranked for the meal being added to: foods she has had in this meal first, then by how many different days, then the most recent.
 * With a query only the entries whose name contains it are kept (they sit above the catalogue results).
 */
export function rankRecents(entries: readonly FoodLogEntry[], meal: MealSlot, query = '', limit = MAX_RECENTS): RecentChoice[] {
  const q = query.trim().toLowerCase();
  const groups = new Map<string, { days: Set<DateKey>; latest: FoodLogEntry; latestMeal?: FoodLogEntry }>();
  for (const e of entries) {
    const key = recentKey(e);
    if (!key || (q && !e.name.toLowerCase().includes(q))) continue;
    const g = groups.get(key) ?? { days: new Set<DateKey>(), latest: e };
    g.days.add(e.date);
    if (stamp(e) > stamp(g.latest)) g.latest = e;
    if (e.meal === meal && (!g.latestMeal || stamp(e) > stamp(g.latestMeal))) g.latestMeal = e;
    groups.set(key, g);
  }
  return [...groups.entries()]
    .map(([key, g]): RecentChoice => ({ key, entry: g.latestMeal ?? g.latest, days: g.days.size, lastDate: g.latest.date, inMeal: !!g.latestMeal }))
    .sort((a, b) => Number(b.inMeal) - Number(a.inMeal) || b.days - a.days || b.lastDate.localeCompare(a.lastDate) || a.entry.name.localeCompare(b.entry.name))
    .slice(0, limit);
}

/** One-tap log of a recent: same food, same amount, into this meal and day. An ate-out estimate follows the meal. */
export function entryFromRecent(e: FoodLogEntry, meal: MealSlot, date: DateKey, time: string): NewFoodEntry {
  return {
    date, time, meal, foodRef: e.foodRef, name: e.name, grams: e.grams, unit: e.unit, pieces: e.pieces, servings: e.servings, portionLabel: e.portionLabel,
    nutrients: e.nutrients, kcal: e.kcal, source: e.source === 'eating-out' ? 'eating-out' : 'repeat', eatingOut: e.eatingOut, quick: e.quick,
    ...(meal !== e.meal ? movePatch(e, meal) : {}),
  };
}
