import type { InventoryItem, TeaType } from '../db/entities.ts';
import { afterCutoff } from '../caffeine.ts';
import { inferTeaMeta } from './catalog.ts';
import { isCalmEveningTea } from './interactions.ts';

export type TeaDaySlot = 'morning' | 'noon' | 'afternoon' | 'evening';

/** Determine the current tea time-of-day slot from local hour (0..23). */
export function teaSlotForHour(hour: number): TeaDaySlot {
  if (hour < 11) return 'morning';
  if (hour < 15) return 'noon';
  if (hour < 19) return 'afternoon';
  return 'evening';
}

const SLOT_PREFS: Record<TeaDaySlot, readonly TeaType[]> = {
  morning: ['matcha', 'black', 'green', 'oolong', 'puerh', 'white', 'rooibos', 'herbal'],
  noon: ['green', 'oolong', 'white', 'puerh', 'black', 'matcha', 'herbal', 'rooibos'],
  afternoon: ['white', 'oolong', 'rooibos', 'herbal', 'green', 'puerh', 'black', 'matcha'],
  evening: ['herbal', 'rooibos'],
};

export interface TeaRecommendation {
  slot: TeaDaySlot;
  caffeineFreeOnly: boolean;
  /** Up to 3 best-matching teas from the user's own shelf. */
  picks: InventoryItem[];
}

/**
 * Recommend up to 3 teas from the user's shelf for the current time of day
 * (morning, noon, afternoon, evening), respecting their caffeine cutoff.
 */
export function recommendTeasForSlot(
  teas: readonly InventoryItem[],
  opts: { hour: number; timeHHMM?: string; caffeineCutoff?: string; limit?: number },
): TeaRecommendation {
  const slot = teaSlotForHour(opts.hour);
  const pastCutoff = Boolean(opts.timeHHMM && opts.caffeineCutoff && afterCutoff(opts.timeHHMM, opts.caffeineCutoff));
  const caffeineFreeOnly = slot === 'evening' || pastCutoff;
  const limit = opts.limit ?? 3;

  const inStock = teas.filter((t) => t.quantity > 0);
  const pool = inStock.length ? inStock : [...teas];

  const eligible = caffeineFreeOnly
    ? pool.filter((t) => (t.tea ?? inferTeaMeta(t.name)).caffeine === 'none')
    : pool;

  const prefs = SLOT_PREFS[slot];
  const score = (item: InventoryItem): number => {
    const meta = item.tea ?? inferTeaMeta(item.name);
    let s = 0;
    const idx = prefs.indexOf(meta.teaType);
    s += idx >= 0 ? (prefs.length - idx) * 10 : 0;
    if (meta.favorite) s += 6;
    if (slot === 'evening' && isCalmEveningTea(item.name, meta)) s += 15;
    if (slot === 'morning' && (meta.caffeine === 'high' || meta.caffeine === 'medium')) s += 8;
    if (slot === 'noon' && (meta.teaType === 'green' || meta.teaType === 'oolong' || meta.teaType === 'white')) s += 8;
    if (slot === 'afternoon' && !caffeineFreeOnly && (meta.caffeine === 'low' || meta.caffeine === 'none')) s += 6;
    return s;
  };

  const picks = [...eligible]
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
    .slice(0, limit);

  return { slot, caffeineFreeOnly, picks };
}
