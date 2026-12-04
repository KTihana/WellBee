import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { DateKey } from '../db/entities.ts';

/** fresh = more than 3 days left, soon = 1 to 3 days, today = today or past the date, none = no date known. */
export type Fresh = 'fresh' | 'soon' | 'today' | 'none';
export const SOON_DAYS = 3;

export const shiftKey = (day: DateKey, n: number): DateKey => format(addDays(parseISO(day), n), 'yyyy-MM-dd');

/** Whole days from `today` to `expiry` (negative = past). null when there is no date. */
export function daysLeft(expiry: DateKey | undefined, today: DateKey): number | null {
  return expiry ? differenceInCalendarDays(parseISO(expiry), parseISO(today)) : null;
}

export function freshness(expiry: DateKey | undefined, today: DateKey): { state: Fresh; days: number | null } {
  const days = daysLeft(expiry, today);
  if (days === null) return { state: 'none', days };
  return { state: days <= 0 ? 'today' : days <= SOON_DAYS ? 'soon' : 'fresh', days };
}

export interface Perishable { name: string; expiry?: DateKey; location?: string }

/** Items to use first (today or the next few days), soonest first. */
export function useSoon<T extends Perishable>(items: T[], today: DateKey): T[] {
  return items
    .filter((i) => { const f = freshness(i.expiry, today).state; return f === 'soon' || f === 'today'; })
    .sort((a, b) => (a.expiry ?? '').localeCompare(b.expiry ?? '') || a.name.localeCompare(b.name));
}

/** The calm Today line: only items that go off today or tomorrow. */
export function nudgeItems<T extends Perishable>(items: T[], today: DateKey): T[] {
  return useSoon(items, today).filter((i) => (daysLeft(i.expiry, today) ?? 9) <= 1);
}

export interface Stock { quantity: number; unit: string }
/** One tap on Use: count down a counted item (pieces, packs), otherwise it is used up. */
export function useUp(item: Stock): { kind: 'dec'; quantity: number } | { kind: 'remove' } {
  return item.unit === 'pcs' && item.quantity > 1 ? { kind: 'dec', quantity: item.quantity - 1 } : { kind: 'remove' };
}
