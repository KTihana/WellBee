import type { DateKey, InventoryItem, SupplementStackItem } from '../db/entities.ts';
import { doseText, isOwned, slotOf, SLOTS, type Slot } from './stack.ts';
import { scoopLabel, stockPerDay } from './dose.ts';
import { daysLeft, isLow, perDay, ticksPerDay } from './stock.ts';

/**
 * The supplement SHELF: one product per thing she owns. A supplement taken twice a day is two stack records (a morning tick and an evening tick,
 * e.g. Hericium "2 + 2 capsules"); here they are ONE product with one schedule. Pure (no storage); records are never changed by grouping.
 */
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');

/** The group a record belongs to: its `groupKey`, else its name (records made before the shelf existed). */
export const groupKeyOf = (s: Pick<SupplementStackItem, 'name' | 'groupKey'>): string => s.groupKey ?? `n:${norm(s.name)}`;

export interface SuppProduct {
  key: string;
  /** one record per time of day, morning first */
  records: SupplementStackItem[];
  /** the record that carries the shared facts and the counted stock */
  primary: SupplementStackItem;
  name: string; brand?: string; form?: string;
  slots: Slot[];
  /** pack units used per day (the stock countdown) */
  perDay: number;
  /** ticks per day (one per record's times of day) */
  servings: number;
}

const slotRank = (s: SupplementStackItem) => SLOTS.indexOf(slotOf(s));

/** Group any records into products (same key = one product), first-seen order, records morning to evening. No filtering: the doctor report keeps stopped and used-up ones. */
export function groupRecords(records: readonly SupplementStackItem[]): SuppProduct[] {
  const by = new Map<string, SupplementStackItem[]>();
  for (const s of records) {
    const k = groupKeyOf(s);
    by.set(k, [...(by.get(k) ?? []), s]);
  }
  return [...by.entries()].map(([key, rs]) => {
    const sorted = [...rs].sort((a, b) => slotRank(a) - slotRank(b));
    const primary = sorted.find((r) => r.inventoryItemId) ?? sorted[0];
    const named = sorted.find((r) => r.brand) ?? primary;
    return { key, records: sorted, primary, name: primary.name, brand: named.brand, form: sorted.find((r) => r.form)?.form,
      slots: [...new Set(sorted.map(slotOf))], perDay: sorted.reduce((n, r) => n + perDay(r), 0), servings: sorted.reduce((n, r) => n + ticksPerDay(r), 0) };
  });
}

/** The shelf: owned records that are not stopped or used up, as products (a twice-a-day supplement is one product). */
export const groupProducts = (records: readonly SupplementStackItem[]): SuppProduct[] => groupRecords(records.filter((s) => !s.stoppedOn && !s.ranOutAt && isOwned(s)));

/** "2 capsules" when every record has the same dose, else "2 capsules + 1 capsule" (morning first). Empty when no dose is given. */
export function doseSummary(p: Pick<SuppProduct, 'records'>, lang?: string): string {
  const d = p.records.map((r) => (lang && scoopLabel(r, lang)) || doseText(r));
  if (!d.some(Boolean)) return '';
  return d.every((x) => x === d[0]) ? d[0] : d.filter(Boolean).join(' + ');
}

/** The counted pack behind a product (any record may carry the link). */
export const stockLinkOf = (records: readonly Pick<SupplementStackItem, 'inventoryItemId'>[]): string | undefined => records.find((r) => r.inventoryItemId)?.inventoryItemId;

export interface ShelfFacts { stock?: InventoryItem; low: boolean; daysLeft: number | null; expiry: { on: DateKey; soon: boolean; past: boolean } | null }

/** Add `months` to a day key. */
export function addMonths(day: DateKey, months: number): DateKey {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** The day it should be used by: the printed best-before, or when it was started plus its PAO months, whichever is first. */
export function expiryOf(p: Pick<SuppProduct, 'records' | 'primary'>, today: DateKey): ShelfFacts['expiry'] {
  const sets = p.records.flatMap((r) => [r.bestBefore, r.paoMonths && r.startedOn ? addMonths(r.startedOn, r.paoMonths) : undefined]).filter((x): x is DateKey => !!x).sort();
  const on = sets[0];
  if (!on) return null;
  return { on, past: on < today, soon: on >= today && on <= addMonths(today, 1) };
}

export function factsOf(p: SuppProduct, stock: InventoryItem | undefined, today: DateKey): ShelfFacts {
  const per = stockPerDay(p.records, stock); // a tub in grams counts down by the grams a day, a pack by the pills a day
  return { stock, low: stock ? isLow(stock.quantity, per) : false, daysLeft: stock ? daysLeft(stock.quantity, per) : null, expiry: expiryOf(p, today) };
}

/** Per-day amount of an active: its amount per serving times the servings (ticks) a day. */
export const perDayAmount = (amount: number, p: Pick<SuppProduct, 'servings'>): number => Math.round(amount * p.servings * 100) / 100;

/** The most the label names for a day ("1 capsule daily", "max 2 tablets"), read from the product note; null when it names none. A gentle hint only, never a block. */
export function labelMax(note: string | undefined): number | null {
  if (!note) return null;
  const m = /(\d+)\s*(?:capsules?|tablets?|gummies|gummy|kapsul\w*|tablet\w*)\s+(?:daily|a day|per day|dnevno)/i.exec(note) ?? /(?:max(?:imum)?|najviše|najvise)\.?\s*(\d+)/i.exec(note);
  return m ? Number(m[1]) : null;
}
