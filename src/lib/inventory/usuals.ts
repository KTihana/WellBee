import type { DateKey } from '../db/entities.ts';
import { norm } from './shelfLife.ts';

export interface Usual { name: string; count: number; last: DateKey }
export type UsualMap = Record<string, Usual>;

/** What a fresh Inventory suggests until it has learned the user's own restocks (plain, vegetarian, no spinach, no dairy). */
export const STARTER_USUALS: { en: string; hr: string }[] = [
  { en: 'Eggs', hr: 'Jaja' }, { en: 'Tofu', hr: 'Tofu' }, { en: 'Oats', hr: 'Zobene pahuljice' }, { en: 'Bananas', hr: 'Banane' }, { en: 'Chickpeas', hr: 'Slanutak' },
];

/** Count one more restock of `name` (by its normalised name; the latest spelling wins). */
export function learnUsual(map: UsualMap, name: string, today: DateKey): UsualMap {
  const key = norm(name);
  if (!key) return map;
  const cur = map[key];
  return { ...map, [key]: { name: name.trim(), count: (cur?.count ?? 0) + 1, last: today } };
}

/** Most restocked first, then most recent; anything already in stock is left out. */
export function rankUsuals(map: UsualMap, inStock: string[], limit = 6): string[] {
  const have = new Set(inStock.map(norm));
  return Object.entries(map)
    .filter(([k, u]) => u.count >= 1 && !have.has(k))
    .sort((a, b) => b[1].count - a[1].count || b[1].last.localeCompare(a[1].last) || a[1].name.localeCompare(b[1].name))
    .slice(0, limit).map(([, u]) => u.name);
}
