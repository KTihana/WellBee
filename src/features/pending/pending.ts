import { SHEET_NAME } from '../../lib/skin/masks.ts';
import { isSampleMode } from '../../lib/sample/mode.ts';
import i18n from '../../i18n';
import { logService, useToast, type UndoHandle } from '../../lib/log';
import type { DateKey, Entity, SupplementStackItem } from '../../lib/db/entities.ts';
import { Repo } from '../../lib/db/repo.ts';
import { slotFields, type Slot } from '../../lib/supplements/stack.ts';
import type { CatalogKind, CatalogProduct } from '../../lib/products/types.ts';
import { normalizeBarcode } from '../../lib/barcode/validate.ts';
import { draftFromCatalog, fullName, type ProductDraft } from '../products/draft.ts';
import { createOnShelfRecord } from '../products/actions.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import './strings.ts';

/**
 * Pending adds: a batch of products (read from photos of the packs) that ships inside the app, so one card on Today can put them on the shelves
 * like a manual add would. Nothing is sent anywhere and nothing needs a PIN: the data is part of the app's own code.
 * A new batch (a new id in `src/data/pendingAdds.json`) brings up a new card; what happened to a batch is a synced record (`batch:<id>`).
 */
export interface PendingProduct {
  id: string; shelf: CatalogKind;
  brandId: string; brand: string; name: string; type: string;
  ean?: string; inci: string[]; paoMonths?: number;
  /** hair: how the label says to use it, per language (becomes the product's directions; only where the label was read) */
  directions?: { en: string; hr: string };
  /** single-use masks: how many are in the pack (the Masks tab counts them down) */
  count?: number; photos?: string[];
}
export interface PendingSupplement {
  id: string; shelf: 'supplements';
  brand: string; name: string; form: string;
  /** one stack record per entry (one tick a day each): "2 + 2 capsules" is a morning and an evening record */
  doses: { slot: Slot; dose: number; unit: string }[];
  /** false = not for pregnancy (the app hides it in pregnancy mode); null = unknown */
  pregnancySafe: boolean | null;
  /** what is in ONE serving (one tick: the doses of this item), amounts as on the label */
  actives?: { name: string; amount: number; unit: string }[];
  paoMonths?: number;
  /** a short note shown on the shelf product (how to take it, warnings), per language */
  note: { en: string; hr: string };
  ean?: string; photos?: string[];
}
export type PendingItem = PendingProduct | PendingSupplement;
export interface Batch { id: string; items: PendingItem[] }

export const isSupplement = (i: PendingItem): i is PendingSupplement => i.shelf === 'supplements';
/** The name as shown in lists (brand first when it is not already in it). */
export const displayName = (i: PendingItem): string => fullName(i.name, i.brand);

/** Where an item goes, in the order the card lists them: face masks have their own place (Skin care > Masks), apart from the routine products. */
export type Dest = 'hair' | 'skin' | 'masks' | 'teeth' | 'supplements';
export const DESTS: readonly Dest[] = ['hair', 'skin', 'masks', 'teeth', 'supplements'];
export const destOf = (i: PendingItem): Dest => (isSupplement(i) ? 'supplements' : i.shelf === 'skin' && i.type === 'mask' ? 'masks' : i.shelf);
/** The items grouped by destination, empty groups left out. */
export const groupByDest = (items: readonly PendingItem[]): { dest: Dest; items: PendingItem[] }[] =>
  DESTS.map((dest) => ({ dest, items: items.filter((i) => destOf(i) === dest) })).filter((g) => g.items.length);

export async function loadBatches(): Promise<Batch[]> {
  const m = await import('../../data/pendingAdds.json');
  return (m.default as unknown as { batches: Batch[] }).batches;
}

/* ---------- what is already on the shelves ---------- */
export interface Existing {
  products: { shelf: CatalogKind; name: string; brand?: string; barcode?: string }[];
  supplements: { name: string; stopped: boolean }[];
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
const code = (s?: string) => (s ? normalizeBarcode(s)?.code ?? s.replace(/\D/g, '') : '');

/** Already there: the same barcode, or the same brand + name (accents, case and spacing ignored). A supplement counts when one with that name is still taken. */
export function isDuplicate(item: PendingItem, have: Existing): boolean {
  if (isSupplement(item)) return have.supplements.some((s) => !s.stopped && (norm(s.name) === norm(item.name) || norm(s.name) === norm(fullName(item.name, item.brand))));
  const ean = code(item.ean), key = norm(fullName(item.name, item.brand));
  return have.products.some((p) => p.shelf === item.shelf && ((ean && code(p.barcode) === ean) || norm(fullName(p.name, p.brand)) === key));
}

export async function readExisting(): Promise<Existing> {
  const [hair, skin, teeth, supp] = await Promise.all([logService('hairShelf').list(), logService('skinShelf').list(), logService('teethShelf').list(), logService('supplements').list()]);
  const mk = (shelf: CatalogKind) => (p: { name: string; barcode?: string; info?: { brand?: string; barcode?: string } }) => ({ shelf, name: p.name, brand: p.info?.brand, barcode: p.barcode ?? p.info?.barcode });
  return { products: [...hair.map(mk('hair')), ...skin.map(mk('skin')), ...teeth.map(mk('teeth'))], supplements: supp.map((s) => ({ name: s.name, stopped: !!s.stoppedOn })) };
}

/* ---------- mapping to the app's own records ---------- */
/** The catalog row of a product (the same shape the search and barcode lookup give), then the draft the manual add saves. */
export const catalogOf = (p: PendingProduct): CatalogProduct => ({ brand: p.brandId, brandName: p.brand, name: p.name, type: p.type, ean: p.ean ?? '', inci: p.inci, source: { kind: p.inci.length ? 'photo' : 'none', url: '' } });
export function draftOf(p: PendingProduct, lang = 'en'): ProductDraft {
  const d = draftFromCatalog(catalogOf(p));
  if (p.directions) d.info.directions = lang.startsWith('hr') ? p.directions.hr : p.directions.en;
  return d;
}

const daily = (today: DateKey) => ({ kind: 'everyNDays', startDate: today, interval: 1 }) as const;
/**
 * The supplement stack records of one item: one per dose slot (a twice-a-day supplement is a morning and an evening record), all with the same
 * `groupKey` so the shelf shows ONE product; brand, the amounts of one serving, PAO, the short note and the barcode ride on every record.
 */
export function supplementRecords(s: PendingSupplement, lang: string, today: DateKey): Omit<SupplementStackItem, 'id' | 'createdAt' | 'updatedAt'>[] {
  const note = lang.startsWith('hr') ? s.note.hr : s.note.en;
  return s.doses.map((d) => ({
    name: s.name, brand: s.brand, form: s.form, dose: d.dose, doseUnit: d.unit, ...slotFields(d.slot),
    schedule: daily(today), reason: 'self', basis: 'self' as const, startedOn: today, pregnancySafe: s.pregnancySafe, groupKey: `g-${s.id}`,
    ...(s.actives?.length ? { actives: s.actives } : {}), ...(s.paoMonths ? { paoMonths: s.paoMonths } : {}), note, ...(s.ean ? { barcode: s.ean } : {}),
  }));
}

/* ---------- what happened to a batch (a synced record, `batch:<id>`; not a `pref:` one, so Restart keeps it) ---------- */
export type BatchState = { state: 'done' | 'dismissed' } | { state: 'later'; day: DateKey };
interface BatchEntry extends Entity { value: BatchState }
const repo = new Repo<BatchEntry>('settings');
const idOf = (batch: string) => `batch:${batch}`;
export async function readBatchState(batch: string): Promise<BatchState | undefined> {
  const r = await repo.get(idOf(batch));
  return r && !r.deletedAt ? r.value : undefined;
}
/** Shown unless added or dismissed (on any device), or put off today. */
export const batchVisible = (st: BatchState | undefined, today: DateKey): boolean => !st || (st.state === 'later' && st.day !== today);
/** "Not now" never undoes a finished batch: a done or dismissed record wins over a later one from another device. */
export const nextBatchState = (cur: BatchState | undefined, want: BatchState): BatchState => (cur && cur.state !== 'later' && want.state === 'later' ? cur : want);
export async function writeBatchState(batch: string, want: BatchState): Promise<void> {
  const cur = await repo.get(idOf(batch));
  const next = nextBatchState(cur && !cur.deletedAt ? cur.value : undefined, want);
  await repo.put({ ...(cur ?? {}), id: idOf(batch), value: next } as never);
}
export const clearBatchState = (batch: string) => repo.remove(idOf(batch));

/** The batch to offer now: the first one not finished, with the items that are not on a shelf yet. A batch whose items are all there is marked done. */
export async function findPending(today: DateKey = dayKeyOf()): Promise<{ batch: Batch; items: PendingItem[] } | null> {
  if (isSampleMode()) return null; // Sample data: never offer real products there (Add all would land in the sample DB); the batch state stays untouched for real mode
  const have = await readExisting();
  const batches = await loadBatches();
  for (const b of batches) { const st = await readBatchState(b.id); if (st?.state === 'later' && st.day === today) return null; } // "Not now" quiets every card for the day
  for (const b of batches) {
    if (!batchVisible(await readBatchState(b.id), today)) continue;
    const items = b.items.filter((i) => !isDuplicate(i, have));
    if (items.length) return { batch: b, items };
    await writeBatchState(b.id, { state: 'done' });
  }
  return null;
}

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const all = (hs: UndoHandle[]): UndoHandle => ({ expiresAt: Math.min(...hs.map((h) => h.expiresAt)), undo: async () => (await Promise.all(hs.map((h) => h.undo()))).every(Boolean) });

/**
 * "Add all": every ticked item that is not on a shelf yet goes through the same creates a manual add uses (shelf products, supplement stack records),
 * the batch is marked done, and one Undo toast takes everything back (the batch is offered again). Returns how many items were added.
 */
export async function addPending(batch: Batch, chosen: readonly PendingItem[]): Promise<number> {
  const have = await readExisting();
  const todo = chosen.filter((i) => !isDuplicate(i, have));
  const hs: UndoHandle[] = [];
  try {
    const today = dayKeyOf();
    for (const i of todo) {
      if (isSupplement(i)) for (const rec of supplementRecords(i, i18n.language, today)) hs.push((await logService('supplements').create(rec as never)).undo);
      else hs.push((await createOnShelfRecord(i.shelf, draftOf(i, i18n.language), { paoMonths: i.paoMonths, ...(i.shelf === 'skin' && i.type === 'mask' ? { packLeft: i.count ?? 1, singleUse: i.count !== undefined || SHEET_NAME.test(i.name) } : { packLeft: i.count }) })).undo);
    }
    await writeBatchState(batch.id, { state: 'done' });
  } catch {
    for (const h of hs) await h.undo().catch(() => false); // all or nothing
    useToast.getState().show(t('log.error'));
    return 0;
  }
  const undo = all(hs);
  useToast.getState().show(t('pending.added', { count: todo.length }), { expiresAt: undo.expiresAt, undo: async () => { const ok = await undo.undo(); await clearBatchState(batch.id).catch(() => undefined); return ok; } });
  return todo.length;
}
