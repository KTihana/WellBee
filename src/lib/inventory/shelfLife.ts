import shelf from '../../data/inventory/shelf-life.json';
import foods from '../../data/foods/price-foods.json';
import type { DateKey, InventoryKind } from '../db/entities.ts';
import { shiftKey } from './freshness.ts';

export type Place = 'fridge' | 'freezer' | 'pantry';
export const PLACES: Place[] = ['fridge', 'freezer', 'pantry'];
export interface Shelf { loc: Place; days: number }
interface PriceFood { id: string; en: string; hr: string; cat: string }

const FOODS = foods as PriceFood[];
const CATS = shelf.categories as Record<string, Shelf>;
const IDS = shelf.ids as Record<string, Shelf>;
const WORDS = shelf.words as { w: string[]; loc: Place; days: number }[];
const ALIASES = shelf.aliases as Record<string, string>;

/** Lower case, no diacritics, words only. */
export const norm = (s: string): string => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** A crude stem so "eggs", "egg", "jaja" and "jaje" meet. */
const stem = (w: string) => (w.length > 4 ? w.replace(/(es|s|i|e|a|u|o)$/, '') : w);
const stems = (s: string) => norm(s.replace(/\([^)]*\)/g, ' ')).split(' ').filter(Boolean).map(stem);

interface Variant { id: string; toks: string[] }
let index: Variant[] | null = null;
const variants = (): Variant[] => (index ??= FOODS.flatMap((f) => [f.en, f.hr].map((n) => ({ id: f.id, toks: stems(n) })).filter((v) => v.toks.length)));

/** The price-foods entry a typed or scanned name most likely means; null when nothing fits well enough. */
export function matchFood(name: string): { id: string; cat: string } | null {
  const q = norm(name);
  if (q.length < 3) return null;
  const alias = ALIASES[q] ?? ALIASES[q.split(' ')[0]!];
  if (alias) { const f = FOODS.find((x) => x.id === alias); if (f) return { id: f.id, cat: f.cat }; }
  const qs = stems(name);
  let best: { id: string; score: number } | null = null;
  for (const v of variants()) {
    let score = 0;
    if (v.toks.join(' ') === qs.join(' ')) score = 100;
    else if (qs.every((t) => v.toks.includes(t))) score = 60 - (v.toks.length - qs.length); // the name is wholly inside a more specific food
    else if (v.toks.every((t) => qs.includes(t))) score = 50 + v.toks.length - (qs.length - v.toks.length); // a food plus unexplained words
    if (score >= 28 && (!best || score > best.score)) best = { id: v.id, score };
  }
  const f = best && FOODS.find((x) => x.id === best.id);
  return f ? { id: f.id, cat: f.cat } : null;
}

const wordShelf = (name: string): Shelf | null => {
  const toks = norm(name).split(' ');
  for (const row of WORDS) if (row.w.some((w) => toks.some((t) => t === w || (w.length >= 4 && t.startsWith(w))))) return { loc: row.loc, days: row.days };
  return null;
};

export interface Inferred { priceId: string | null; kind: InventoryKind; location: Place; days: number | null }

/** Where it lives and how long it keeps, from the name (and the price-foods id or category when already known). Never needs the user. */
export function inferShelf(name: string, known?: { priceId?: string | null; cat?: string | null }): Inferred {
  const m = known?.priceId ? { id: known.priceId, cat: FOODS.find((f) => f.id === known.priceId)?.cat ?? known.cat ?? '' } : matchFood(name);
  const cat = m?.cat ?? known?.cat ?? '';
  const kind: InventoryKind = cat === 'supplements' ? 'supplement' : cat === 'skincare' ? 'skincare' : 'food';
  const s = (m && IDS[m.id]) || wordShelf(name) || CATS[cat] || null;
  return { priceId: m?.id ?? null, kind, location: s?.loc ?? 'pantry', days: s?.days ?? null };
}

/** Use-by date for an item put away on `from`. */
export const expiryFrom = (from: DateKey, days: number | null): DateKey | undefined => (days === null ? undefined : shiftKey(from, days));

/** A scanned product's food-database category as a price-foods category (best effort). */
export function catFromFoodCategory(c: string): string | null {
  const map: Record<string, string> = { fruit: 'produce', vegetable: 'produce', dairy: 'dairy', egg: 'eggs', legume: 'legumes', nuts_seeds: 'nuts_seeds', grain: 'grains', cereal: 'grains', baked: 'grains', beverage: 'beverages', spice: 'spices', fat_oil: 'other', sauce_soup: 'other', sweets: 'other', snacks: 'other' };
  return map[c] ?? null;
}
