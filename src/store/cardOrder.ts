import { create } from 'zustand';

/** Arranged card order per page (`[]` = the page's own order). Mirrored into synced `pref:order:<pageId>` records by features/sync/orderPrefs.ts. */
interface CardOrderState {
  orders: Record<string, string[]>;
  setOrder: (page: string, ids: string[]) => void;
  reset: (page: string) => void;
  resetAll: () => void;
}
export const useCardOrders = create<CardOrderState>()((set) => ({
  orders: {},
  setOrder: (page, ids) => set((s) => ({ orders: { ...s.orders, [page]: ids } })),
  reset: (page) => set((s) => (s.orders[page]?.length ? { orders: { ...s.orders, [page]: [] } } : s)),
  resetAll: () => set((s) => ({ orders: Object.fromEntries(Object.keys(s.orders).map((k) => [k, []])) })),
}));
