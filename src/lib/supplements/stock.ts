import type { InventoryItem } from '../db/entities.ts';

/** Add it to the shopping list when about this many days of supply are left. */
export const LOW_DAYS = 7;

/** Units of the pack one tick uses: "2 capsules" = 2, "300 mg" = 1 (a dose in mg is a strength, not a count). */
const COUNT_UNIT = /^(capsules?|caps?|kapsul\w*|tablets?|tabs?|tablet\w*|pills?|gumm(y|ies))$/i;
export const isCountUnit = (unit: string): boolean => COUNT_UNIT.test((unit ?? '').trim());
export const unitsPerTick = (s: { dose: number; doseUnit: string }): number => (isCountUnit(s.doseUnit) && s.dose >= 1 ? Math.floor(s.dose) : 1);
/** Ticks per day of one record: one per time of day (at least one). */
export const ticksPerDay = (s: { timesOfDay: readonly unknown[] }): number => Math.max(1, (s.timesOfDay ?? []).length);
/** Pack units used per day by one record: its ticks times what a tick uses. */
export const perDay = (s: { timesOfDay: readonly unknown[]; dose?: number; doseUnit?: string }): number => ticksPerDay(s) * unitsPerTick({ dose: s.dose ?? 0, doseUnit: s.doseUnit ?? '' });
export const daysLeft = (quantity: number, perDayCount: number): number => Math.floor(quantity / Math.max(1, perDayCount));
export const isLow = (quantity: number, perDayCount: number): boolean => daysLeft(quantity, perDayCount) <= LOW_DAYS;

/** A tick takes its amount (1 pill, or "2 capsules" = 2) off the count (never below 0); an untick puts back what the tick took (the amount on its record; older ticks took 1). */
export function afterTick(quantity: number, amount = 1): { quantity: number; counted: boolean } {
  return quantity > 0 ? { quantity: Math.max(0, quantity - amount), counted: true } : { quantity: 0, counted: false };
}
export const afterUntick = (quantity: number, counted: boolean, amount = 1): number => (counted ? quantity + amount : quantity);

/**
 * What to do with the shopping list for one counted supplement: add it ONCE when low (and not already listed in this low spell), take the
 * automatic entry off again when the count is back up. `listed` = it was already put on the list; `onList` = an entry exists right now.
 */
export function listAction(o: { quantity: number; perDay: number; listed: boolean; onList: boolean }): 'add' | 'remove' | null {
  const low = isLow(o.quantity, o.perDay);
  if (low && !o.listed && !o.onList) return 'add';
  if (!low && (o.listed || o.onList)) return 'remove';
  return null;
}

/** The one-tap refill after a purchase: the last pack size, 0 when unknown. */
export const refillAmount = (inv: Pick<InventoryItem, 'packSize'>): number => (inv.packSize && inv.packSize > 0 ? Math.round(inv.packSize) : 0);

/** The count after a refill (state to write). */
export function refilled(inv: Pick<InventoryItem, 'quantity' | 'packSize'>): number { return inv.quantity + refillAmount(inv); }
