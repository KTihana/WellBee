import i18n from '../../i18n';
import { create } from 'zustand';
import { logService, onLogChange, useToast, type UndoHandle } from '../../lib/log';
import type { InventoryItem, SupplementStackItem } from '../../lib/db/entities.ts';
import { cheapestStore } from '../../lib/inventory/stores.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import { groupKeyOf } from '../../lib/supplements/shelf.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { fullName } from './draft.ts';
import { shelfService } from './actions.ts';
import './strings.ts';

/**
 * The ONE "Ran out" pattern (Potrošeno) for every shelf: skin, masks, hair, teeth and supplements.
 * Either answer takes the item off the shelf (the record stays, `ranOutAt`); "Add to shopping list" also puts it on the list. One Undo toast reverses everything.
 * Bought again (shopping-list tick) or added again from search brings it back as a fresh item (see `createOnShelfRecord`, `restoreSupplement`).
 */
export type RanKind = 'skin' | 'hair' | 'teeth' | 'supplement';
export type RanChoice = 'list' | 'ignore';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const list = () => logService('shoppingList');
const all = (hs: UndoHandle[]): UndoHandle => ({ expiresAt: Math.min(...hs.map((h) => h.expiresAt)), undo: async () => (await Promise.all(hs.map((h) => h.undo()))).every(Boolean) });
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function shelfRanOut(kind: Exclude<RanKind, 'supplement'>, id: string, choice: RanChoice, today: string): Promise<{ label: string; hs: UndoHandle[] } | null> {
  const svc = shelfService(kind);
  const p = await svc.get(id) as unknown as { id: string; name: string; type: string; packLeft?: number; info?: { brand?: string } & Record<string, unknown> } | undefined;
  if (!p) return null;
  const upd = await svc.update(id, { ranOutAt: today } as never);
  // the last single-use mask: Undo gives the mask back WITH its last one (not a mask on the shelf with nothing left); one record, so one write after the other
  const last = kind === 'skin' && p.packLeft === 0;
  const hs: UndoHandle[] = [last ? { expiresAt: upd.undo.expiresAt, undo: async () => { const ok = await upd.undo.undo(); await svc.update(id, { packLeft: 1 } as never); return ok; } } : upd.undo];
  if (choice === 'list') {
    const open = (await list().list()).some((e) => e.kind === kind && !e.checked && same(e.name, p.name));
    if (!open) hs.push((await list().create({ name: p.name, checked: false, kind, source: 'manual', product: { ...p.info, type: p.type, link: undefined } } as never)).undo);
  }
  return { label: fullName(p.name, p.info?.brand), hs };
}

/** A counted supplement: the stack item leaves the stack and Today; the low-stock list entry is kept ("list") or taken off ("ignore"). */
async function supplementRanOut(id: string, choice: RanChoice, today: string): Promise<{ label: string; hs: UndoHandle[] } | null> {
  const s = await logService('supplements').get(id);
  if (!s) return null;
  const hs: UndoHandle[] = [(await logService('supplements').update(id, { ranOutAt: today })).undo];
  // a shelf product taken twice a day is two records: the whole product leaves the shelf, Today and the routine together
  const k = groupKeyOf(s);
  const sibs = (await logService('supplements').list()).filter((x) => x.id !== id && !x.stoppedOn && !x.ranOutAt && groupKeyOf(x) === k);
  for (const x of sibs) hs.push((await logService('supplements').update(x.id, { ranOutAt: today })).undo);
  const it = s.inventoryItemId ? await logService('inventory').get(s.inventoryItemId) : undefined;
  const entries = it ? (await list().list()).filter((e) => e.inventoryItemId === it.id) : [];
  if (choice === 'list' && it && !entries.length) {
    hs.push((await list().create({ name: s.name, checked: false, inventoryItemId: it.id, priceId: it.priceId, store: cheapestStore(it.priceId) ?? undefined, source: 'low-stock', kind: 'supplement' })).undo);
    hs.push((await logService('inventory').update(it.id, { listedOn: today })).undo);
  } else if (choice === 'list' && !it) {
    hs.push((await list().create({ name: s.name, checked: false, kind: 'supplement', source: 'manual' })).undo);
  } else if (choice === 'ignore') {
    for (const e of entries) hs.push((await list().remove(e.id)).undo);
    if (it) hs.push((await logService('inventory').update(it.id, { listedOn: today })).undo); // never nag again for this empty pack
  }
  return { label: suppLabel(s.name), hs };
}

/** Pantry food or fridge stock: the stock row goes (Undo brings it back); "list" puts it on the food list with its usual store. */
export async function pantryRanOut(item: InventoryItem, choice: RanChoice): Promise<boolean> {
  try {
    const hs: UndoHandle[] = [(await logService('inventory').remove(item.id)).undo];
    if (choice === 'list') {
      const open = (await list().list()).some((e) => !e.kind && !e.checked && same(e.name, item.name));
      if (!open) hs.push((await list().create({ name: item.name, checked: false, priceId: item.priceId, store: cheapestStore(item.priceId) ?? undefined, source: 'manual' })).undo);
    }
    const name = item.brand ? fullName(item.name, item.brand) : item.name;
    useToast.getState().show(t(choice === 'list' ? 'ranOut.listed' : 'ranOut.ignored', { name }), all(hs));
    return true;
  } catch { useToast.getState().show(t('log.error')); return false; }
}

/** Run out, with the toast and one Undo. Never throws. */
export async function ranOut(kind: RanKind, id: string, choice: RanChoice): Promise<boolean> {
  try {
    const today = dayKeyOf();
    const r = kind === 'supplement' ? await supplementRanOut(id, choice, today) : await shelfRanOut(kind, id, choice, today);
    if (!r) return false;
    useToast.getState().show(t(choice === 'list' ? 'ranOut.listed' : 'ranOut.ignored', { name: r.label }), all(r.hs));
    return true;
  } catch { useToast.getState().show(t('log.error')); return false; }
}

/** A used-up supplement is bought again: it is back on the stack (its counted row then offers the refill). */
export async function restoreSupplement(s: Pick<SupplementStackItem, 'id' | 'ranOutAt'>): Promise<UndoHandle | null> {
  if (!s.ranOutAt) return null;
  return (await logService('supplements').update(s.id, { ranOutAt: undefined })).undo;
}
/** The stack item behind a counted pack (a low-stock list entry that gets ticked "Bought"). */
export async function restoreForStock(inventoryItemId: string): Promise<UndoHandle[]> {
  const every = await logService('supplements').list();
  const keys = new Set(every.filter((s) => s.inventoryItemId === inventoryItemId).map(groupKeyOf));
  const hit = every.filter((s) => s.ranOutAt && (s.inventoryItemId === inventoryItemId || keys.has(groupKeyOf(s))));
  const hs: UndoHandle[] = [];
  for (const s of hit) { const h = await restoreSupplement(s); if (h) hs.push(h); }
  return hs;
}

/* ---------- automatic offers: a mask's last single use, a supplement's count reaching 0 ---------- */
export interface RanAsk { kind: RanKind; id: string; name: string }
export const useRanOutAsk = create<{ ask: RanAsk | null; set: (a: RanAsk | null) => void }>((set) => ({ ask: null, set: (ask) => set({ ask }) }));

/**
 * Watches counts and offers the choice once, the moment a count goes from something to 0: a single-use mask (`packLeft`) or a counted supplement pack.
 * Nothing is offered for what was already 0 when the app opened. Returns the unsubscribe.
 */
export function watchRanOut(): () => void {
  const last = new Map<string, number>();
  const ask = (a: RanAsk) => { if (!useRanOutAsk.getState().ask) useRanOutAsk.getState().set(a); };
  const masks = async () => {
    for (const p of await logService('skinShelf').list()) {
      if (p.packLeft === undefined) continue;
      const prev = last.get(`m${p.id}`);
      last.set(`m${p.id}`, p.packLeft);
      if (prev !== undefined && prev > 0 && p.packLeft === 0 && !p.ranOutAt) ask({ kind: 'skin', id: p.id, name: fullName(p.name, p.info?.brand) });
    }
  };
  const supps = async () => {
    const stack = await logService('supplements').list();
    for (const it of await logService('inventory').list() as InventoryItem[]) {
      if (it.kind !== 'supplement') continue;
      const prev = last.get(`s${it.id}`);
      last.set(`s${it.id}`, it.quantity);
      const s = stack.find((x) => x.inventoryItemId === it.id && !x.stoppedOn);
      if (prev !== undefined && prev > 0 && it.quantity === 0 && s && !s.ranOutAt) ask({ kind: 'supplement', id: s.id, name: suppLabel(s.name) });
    }
  };
  const run = (store: string) => { if (store === 'skinShelf') void masks().catch(() => undefined); else if (store === 'inventory') void supps().catch(() => undefined); };
  void masks().catch(() => undefined); void supps().catch(() => undefined);
  return onLogChange(run);
}
