import prices from '../../data/inventory/price-stores.json';

const TABLE = prices as Record<string, Record<string, number>>;

/** The store that usually has this item cheapest (offline estimates, see docs/price-sources.md). Ties go to the first name A to Z. null = no price data. */
export function cheapestStore(priceId: string | null | undefined): string | null {
  const row = priceId ? TABLE[priceId] : undefined;
  if (!row) return null;
  const best = Object.entries(row).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0];
  return best ? best[0] : null;
}

export interface StoreGroup<T> { store: string | null; items: T[] }

/** Shopping list by store, stores A to Z, "Any store" (null) last. Items keep their order inside a store. */
export function groupByStore<T extends { store?: string }>(items: T[]): StoreGroup<T>[] {
  const map = new Map<string | null, T[]>();
  for (const i of items) { const k = i.store ?? null; map.set(k, [...(map.get(k) ?? []), i]); }
  return [...map.entries()].map(([store, list]) => ({ store, items: list }))
    .sort((a, b) => (a.store === null ? 1 : b.store === null ? -1 : a.store.localeCompare(b.store)));
}
