import i18n from '../../i18n';
import { logService, useToast, type UndoHandle } from '../../lib/log';
import type { ShoppingItem } from '../../lib/db/entities.ts';
import type { HairProductType } from '../../lib/db/hair-entities.ts';
import type { SkinProductType } from '../../lib/db/entities.ts';
import type { CatalogKind } from '../../lib/products/types.ts';
import { fullName, type ProductDraft } from './draft.ts';
import { findRanOut } from '../../lib/products/ranOut.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const list = () => logService('shoppingList');
const all = (hs: UndoHandle[]): UndoHandle => ({ expiresAt: Math.min(...hs.map((h) => h.expiresAt)), undo: async () => (await Promise.all(hs.map((h) => h.undo()))).every(Boolean) });

/** The shopping-list entry of a draft (same store as the food and supplement lists; `kind` keeps them apart). */
export async function addToBuy(kind: CatalogKind, d: ProductDraft, extra: { note?: string; link?: string } = {}): Promise<void> {
  try {
    const info = { ...d.info, type: d.type, link: extra.link?.trim() || undefined };
    const r = await list().create({ name: d.name, note: extra.note?.trim() || undefined, checked: false, kind, source: 'manual', product: info });
    useToast.getState().show(t('prod.onList', { name: fullName(d.name, d.info.brand) }), r.undo);
  } catch { fail(); }
}

/** The draft behind a shopping-list entry (what "Got it" puts on the shelf). */
export const draftOfItem = (i: ShoppingItem): ProductDraft => ({ name: i.name, type: i.product?.type ?? 'other', info: { ...i.product, link: undefined } });

/**
 * "Got it": the entry becomes a shelf product (ingredients and brand kept) and leaves the list; one Undo reverses both.
 * `create` is the section's own add (Skin care or Hair care shelf) and returns its undo handle.
 */
export async function gotIt(item: ShoppingItem, create: (d: ProductDraft) => Promise<UndoHandle>): Promise<void> {
  try {
    const made = await create(draftOfItem(item));
    const gone = await list().remove(item.id);
    useToast.getState().show(t('prod.moved', { name: fullName(item.name, item.product?.brand) }), all([made, gone.undo]));
  } catch { fail(); }
}

export async function removeFromBuy(item: ShoppingItem): Promise<void> {
  try { const r = await list().remove(item.id); useToast.getState().show(t('inv.removed', { name: item.name }), r.undo); } catch { fail(); }
}
/** Save a list read from a photo onto a shopping-list entry. */
export async function saveBuyIngredients(item: ShoppingItem, ingredients: string[]): Promise<void> {
  try { await list().update(item.id, { product: { ...item.product, ingredients, ingredientsUrl: '' } }); } catch { fail(); }
}

/* ---------- the shelf of each section ---------- */
const shelfInput = (kind: CatalogKind, d: ProductDraft) => ({ name: d.name, type: d.type as SkinProductType & HairProductType, barcode: d.info.barcode, info: d.info });
/** The shelf store of a section. */
export const shelfService = (kind: CatalogKind) => (kind === 'skin' ? logService('skinShelf') : kind === 'teeth' ? logService('teethShelf') : logService('hairShelf')) as unknown as ReturnType<typeof logService<'skinShelf'>>;
/** A product that was just put on a shelf. */
export interface AddedProduct { id: string; name: string; type: string }
/** Put a product on the Skin care or Hair care shelf; returns the new record and its undo handle (no toast: the caller shows it). */
export async function createOnShelfRecord(kind: CatalogKind, d: ProductDraft, extra: { paoMonths?: number; packLeft?: number; singleUse?: boolean } = {}): Promise<{ product: AddedProduct; undo: UndoHandle }> {
  // bought again (shopping-list "Bought", or the same product added from search): the used-up record comes back as a fresh item, no duplicate
  const svc = shelfService(kind);
  const gone = findRanOut(await svc.list() as never[], { name: d.name, barcode: d.info.barcode, info: d.info });
  if (gone) {
    const g = gone as { id: string; name: string; type: string; packLeft?: number };
    const patch = { ranOutAt: undefined, openedOn: dayKeyOf(), startWhen: undefined, ...(kind !== 'teeth' && extra.paoMonths ? { paoMonths: extra.paoMonths } : {}), ...(kind === 'skin' && g.packLeft !== undefined ? { packLeft: extra.packLeft } : {}) };
    const r = await svc.update(g.id, patch as never);
    return { product: { id: g.id, name: g.name, type: g.type }, undo: r.undo };
  }
  const input = { ...shelfInput(kind, d), ...(extra.paoMonths && kind !== 'teeth' ? { paoMonths: extra.paoMonths } : {}), ...(extra.packLeft && kind === 'skin' ? { packLeft: extra.packLeft } : {}), ...(extra.singleUse !== undefined && kind === 'skin' ? { singleUse: extra.singleUse } : {}) } as never;
  const r = kind === 'skin' ? await logService('skinShelf').create(input) : kind === 'teeth' ? await logService('teethShelf').create(input) : await logService('hairShelf').create(input);
  return { product: { id: r.record.id, name: r.record.name, type: r.record.type }, undo: r.undo };
}
export const createOnShelf = async (kind: CatalogKind, d: ProductDraft): Promise<UndoHandle> => (await createOnShelfRecord(kind, d)).undo;
/** The add flow's "My shelf": create it and say so with an Undo; returns the product. */
export async function addToShelf(kind: CatalogKind, d: ProductDraft): Promise<AddedProduct | null> {
  try { const r = await createOnShelfRecord(kind, d); useToast.getState().show(t('prod.onShelf', { name: fullName(d.name, d.info.brand) }), r.undo); return r.product; } catch { fail(); return null; }
}
/** "Buy again" from the shelf: the product goes on this section's shopping list with its ingredients. */
export const buyAgainOf = (kind: CatalogKind, name: string, type: string, info: ProductDraft['info'] | undefined) => addToBuy(kind, { name, type, info: info ?? {} });
/** Save a list read from a photo onto a shelf product. */
export async function saveShelfIngredients(kind: CatalogKind, id: string, info: ProductDraft['info'] | undefined, ingredients: string[]): Promise<void> {
  try {
    const patch = { info: { ...info, ingredients, ingredientsUrl: '' } } as never;
    if (kind === 'skin') await logService('skinShelf').update(id, patch); else if (kind === 'teeth') await logService('teethShelf').update(id, patch); else await logService('hairShelf').update(id, patch);
  } catch { fail(); }
}
