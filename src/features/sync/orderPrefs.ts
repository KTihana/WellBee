import type { Entity } from '../../lib/db/entities.ts';
import { Repo } from '../../lib/db/repo.ts';
import { useCardOrders } from '../../store/cardOrder.ts';

/** Card order per page = one small synced record per page (`pref:order:<pageId>`), the same way `pref:sections` is stored. */
interface OrderEntry extends Entity { value: unknown }
const PREFIX = 'pref:order:';
const repo = new Repo<OrderEntry>('settings');
let applying = false;
let unsubscribe: (() => void) | null = null;

/** Records win over the local copy (they are what sync delivers). */
export async function applyOrders(): Promise<void> {
  const orders: Record<string, string[]> = {};
  for (const r of await repo.all()) {
    if (!r.id.startsWith(PREFIX) || r.deletedAt || !Array.isArray(r.value)) continue;
    orders[r.id.slice(PREFIX.length)] = (r.value as unknown[]).filter((x): x is string => typeof x === 'string');
  }
  applying = true;
  try { useCardOrders.setState({ orders }); } finally { applying = false; }
}

export function watchOrders(): void {
  unsubscribe?.();
  unsubscribe = useCardOrders.subscribe((state, prev) => {
    if (applying) return;
    for (const page of Object.keys(state.orders)) {
      if (JSON.stringify(state.orders[page]) === JSON.stringify(prev.orders[page] ?? [])) continue;
      void (async () => {
        const cur = await repo.get(PREFIX + page);
        await repo.put({ ...(cur ?? {}), id: PREFIX + page, value: state.orders[page] } as never);
      })().catch(() => { /* locked */ });
    }
  });
}
export function stopOrders(): void { unsubscribe?.(); unsubscribe = null; }
