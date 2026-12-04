import { restoreForStock } from '../products/ranOut.ts';
import i18n from '../../i18n';
import { isFoodListItem } from '../../lib/inventory/listKind.ts';
import { useToast, logService, type UndoHandle } from '../../lib/log';
import type { DateKey, InventoryItem, ShoppingItem } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useUp } from '../../lib/inventory/freshness.ts';
import { cheapestStore } from '../../lib/inventory/stores.ts';
import { expiryFrom, inferShelf, type Place } from '../../lib/inventory/shelfLife.ts';
import { learnUsual, type UsualMap } from '../../lib/inventory/usuals.ts';
import { itemLabel } from '../../lib/inventory/names.ts';
import './strings.ts';
import '../supplements/strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const place = (p: string) => t(`inv.${p}`).toLowerCase();

/** Several undo handles as one. */
const both = (hs: UndoHandle[]): UndoHandle => ({ expiresAt: Math.min(...hs.map((h) => h.expiresAt)), undo: async () => (await Promise.all(hs.map((h) => h.undo()))).every(Boolean) });

/* ---------- usuals: learned from what she restocks (one encrypted kv record) ---------- */
const USUALS_ID = 'inventory-usuals';
export async function loadUsuals(): Promise<UsualMap> {
  try { const r = await repos.kv.get(USUALS_ID); return r ? (JSON.parse(r.value) as UsualMap) : {}; } catch { return {}; }
}
async function learn(name: string) {
  try { await repos.kv.put({ id: USUALS_ID, value: JSON.stringify(learnUsual(await loadUsuals(), name, dayKeyOf())) }, { silent: true }); } catch { /* a convenience only */ }
}

export interface NewStock { name: string; quantity?: number; unit?: string; barcode?: string; brand?: string; cat?: string | null; priceId?: string | null; quiet?: boolean }

/** The inventory record for a name: location, use-by date and kind inferred; nothing asked. */
export function stockFor(n: NewStock, today: DateKey = dayKeyOf()): Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt'> {
  const inf = inferShelf(n.name, { priceId: n.priceId, cat: n.cat });
  return {
    kind: inf.kind, name: n.name.trim(), brand: n.brand, barcode: n.barcode, quantity: n.quantity ?? 1, unit: n.unit ?? 'pcs', location: inf.location, expiry: expiryFrom(today, inf.days),
    addedOn: today, prices: [], priceId: inf.priceId ?? undefined,
  };
}

/** Put something in the fridge, freezer or pantry: "Tofu added to fridge · Undo". */
export async function addStock(n: NewStock): Promise<InventoryItem | undefined> {
  try {
    const r = await logService('inventory').create(stockFor(n));
    useToast.getState().show(t('inv.added', { name: itemLabel(r.record.name), place: place(r.record.location ?? 'pantry') }), r.undo);
    void learn(n.name);
    return r.record;
  } catch { fail(); }
}

/** Use: count one down, or use it up. "Tofu used · Undo". */
export async function useItem(item: InventoryItem): Promise<void> {
  try {
    const svc = logService('inventory');
    const next = useUp(item);
    const r = next.kind === 'dec' ? await svc.update(item.id, { quantity: next.quantity }) : await svc.remove(item.id);
    useToast.getState().show(t('inv.used', { name: itemLabel(item.name) }), r.undo);
  } catch { fail(); }
}

export async function addToList(name: string, opts: { priceId?: string | null } = {}): Promise<void> {
  try {
    const inf = inferShelf(name, { priceId: opts.priceId });
    const r = await logService('shoppingList').create({ name: name.trim(), checked: false, priceId: inf.priceId ?? undefined, store: cheapestStore(inf.priceId) ?? undefined, source: 'manual' });
    useToast.getState().show(t('inv.listAdded', { name: itemLabel(r.record.name) }), r.undo);
  } catch { fail(); }
}

/** Several things onto the list at once (a recipe's missing ingredients): one toast, one Undo. Names already on the list are skipped. */
export async function addManyToList(items: { name: string; priceId?: string | null }[]): Promise<number> {
  try {
    const svc = logService('shoppingList');
    // dedupe against the FOOD list only: a skin, hair or supplement entry with the same name is a different thing
    const suppStock = new Set((await logService('inventory').list()).filter((i) => i.kind === 'supplement').map((i) => i.id));
    const onList = new Set((await svc.list()).filter((i) => !i.checked && isFoodListItem(i, suppStock)).map((i) => i.name.trim().toLowerCase()));
    const made: Awaited<ReturnType<typeof svc.create>>[] = [];
    for (const it of items) {
      if (onList.has(it.name.trim().toLowerCase())) continue;
      const inf = inferShelf(it.name, { priceId: it.priceId });
      made.push(await svc.create({ name: it.name.trim(), checked: false, priceId: inf.priceId ?? undefined, store: cheapestStore(inf.priceId) ?? undefined, source: 'recipe' }));
    }
    if (made.length) useToast.getState().show(t('inv.listAddedN', { count: made.length }), both(made.map((m) => m.undo)));
    return made.length;
  } catch { fail(); return 0; }
}

/** Ticking a list item moves it into Inventory (location and shelf life inferred). One Undo puts it back on the list. */
export async function tickItem(item: ShoppingItem): Promise<void> {
  try {
    // A supplement that ran low (put on the list by Supplements): it is not new stock. It leaves the list and its row on Supplements offers the one-tap refill.
    const supp = item.source === 'low-stock' && item.inventoryItemId ? await logService('inventory').get(item.inventoryItemId) : undefined;
    if (supp?.kind === 'supplement') {
      const up = await logService('inventory').update(supp.id, { boughtOn: dayKeyOf() });
      const gone = await logService('shoppingList').remove(item.id);
      const back = await restoreForStock(supp.id); // it had run out: back on the stack
      useToast.getState().show(t('supp.bought', { name: itemLabel(item.name) }), both([up.undo, gone.undo, ...back]));
      return;
    }
    const inv = await logService('inventory').create(stockFor({ name: item.name, quantity: item.quantity, unit: item.unit, priceId: item.priceId }));
    const gone = await logService('shoppingList').remove(item.id);
    useToast.getState().show(t('inv.moved', { name: itemLabel(item.name), place: place(inv.record.location ?? 'pantry') }), both([inv.undo, gone.undo]));
    void learn(item.name);
  } catch { fail(); }
}

export async function removeStock(item: InventoryItem): Promise<void> {
  try { const r = await logService('inventory').remove(item.id); useToast.getState().show(t('inv.removed', { name: itemLabel(item.name) }), r.undo); } catch { fail(); }
}
export async function removeFromList(item: ShoppingItem): Promise<void> {
  try { const r = await logService('shoppingList').remove(item.id); useToast.getState().show(t('inv.removed', { name: itemLabel(item.name) }), r.undo); } catch { fail(); }
}
export async function editStock(item: InventoryItem, patch: Partial<InventoryItem>): Promise<void> {
  try { const r = await logService('inventory').update(item.id, patch); useToast.getState().show(t('inv.saved'), r.undo); } catch { fail(); }
}
export type { Place };
