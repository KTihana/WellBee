import { useEffect, useMemo } from 'react';
import { useLog } from '../../lib/log';
import type { InventoryItem, SupplementStackItem } from '../../lib/db/entities.ts';
import type { ListEntry } from '../../lib/dna/types.ts';
import { dnaAvoidFor, isOwned, pregnancyView, slotOf, SLOTS, type Slot } from '../../lib/supplements/stack.ts';
import { matchingFoodEntries } from '../../lib/supplements/foodSync.ts';
import { isLow, perDay, daysLeft } from '../../lib/supplements/stock.ts';
import { factsOf, groupProducts, stockLinkOf, type ShelfFacts, type SuppProduct } from '../../lib/supplements/shelf.ts';
import { useSettings } from '../../store/settings';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import { migrateSuppListKinds } from './actions.ts';

export interface Row {
  s: SupplementStackItem; slot: Slot; taken: boolean;
  /** counted stock (optional) */
  stock?: InventoryItem; low: boolean; left: number | null; bought: boolean;
  /** 'flag' = nobody has marked it safe in pregnancy mode */
  preg: 'show' | 'flag';
  /** a DNA "check first" slug that applies to this item */
  avoid: string | null;
}

/** The stack as rows for today: ticks, counted stock, pregnancy flags and DNA flags. Only supplements she has (isOwned); nothing is pre-filled any more. */
export interface ShelfProduct extends SuppProduct, ShelfFacts { avoid: string | null; preg: 'show' | 'flag' }

export function useStack(forDate?: string): { products: ShelfProduct[]; rows: Row[]; groups: { slot: Slot; rows: Row[] }[]; done: number; total: number; loading: boolean; date: string; suggest: ListEntry[] } {
  const date = forDate ?? dayKeyOf(useNow());
  const stack = useLog('supplements');
  const inv = useLog('inventory');
  const taken = useLog('calendarCompletions', { date });
  const food = useLog('foodLog', { date });
  const mode = useSettings((s) => s.pregnancy);
  const profile = useDnaTargetProfile();
  useEffect(() => { void migrateSuppListKinds(); }, []);
  // strong and moderate evidence only: early evidence never changes a suggestion or a flag (it appears inside Why? only)
  const avoidList = useMemo(() => (profile?.lists['supplements.avoid'] ?? []).filter((e) => e.evidence !== 'preliminary'), [profile]);
  const suggest = useMemo(() => (profile?.lists['supplements.suggest'] ?? []).filter((e) => e.evidence !== 'preliminary'), [profile]);

  const rows = useMemo(() => {
    const ticked = new Set(taken.items.filter((r) => r.status === 'done').map((r) => r.itemId));
    const out: Row[] = [];
    for (const s of stack.items) {
      if (s.stoppedOn || !isOwned(s)) continue; // only what she has: recommendations are not rows
      const view = pregnancyView(s, mode);
      if (view === 'hide') continue;
      const stock = s.inventoryItemId ? inv.items.find((i) => i.id === s.inventoryItemId) : undefined;
      out.push({
        s, slot: slotOf(s), taken: ticked.has(s.id) || matchingFoodEntries(s, food.items).length > 0, stock, bought: !!stock?.boughtOn,
        low: stock ? isLow(stock.quantity, perDay(s)) : false, left: stock ? daysLeft(stock.quantity, perDay(s)) : null,
        preg: view, avoid: dnaAvoidFor(s.name, avoidList),
      });
    }
    return out;
  }, [stack.items, inv.items, taken.items, food.items, mode, avoidList]);

  // the shelf: one product per thing she owns (a twice-a-day supplement is one product with a morning and an evening record)
  const today = date;
  const products = useMemo<ShelfProduct[]>(() => groupProducts(rows.map((r) => r.s)).map((p) => {
    const link = stockLinkOf(p.records);
    const mine = rows.filter((r) => p.records.some((x) => x.id === r.s.id));
    return { ...p, ...factsOf(p, link ? inv.items.find((i) => i.id === link) : undefined, today), avoid: mine.find((r) => r.avoid)?.avoid ?? null, preg: mine.some((r) => r.preg === 'flag') ? 'flag' : 'show' };
  }), [rows, inv.items, today]);

  const groups = SLOTS.map((slot) => ({ slot, rows: rows.filter((r) => r.slot === slot) })).filter((g) => g.rows.length);
  return { products, rows, groups, done: rows.filter((r) => r.taken).length, total: rows.length, loading: stack.loading, date, suggest };
}
