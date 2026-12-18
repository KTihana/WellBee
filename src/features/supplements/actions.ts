import i18n from '../../i18n';
import { useToast, logService, type UndoHandle } from '../../lib/log';
import type { CalendarCompletion, DateKey, FoodLogEntry, InventoryItem, ShoppingItem, SupplementStackItem } from '../../lib/db/entities.ts';
import { Repo } from '../../lib/db/repo.ts';
import { cheapestStore } from '../../lib/inventory/stores.ts';
import { DNA_SUGGESTION, doseText, isOwned, slotFields, slotOf, starterId, type Slot, type StarterItem } from '../../lib/supplements/stack.ts';
import { fallbackProteinEntry, isFoodLikeSupplement, latestMatchingFood, matchingFoodEntries, mealForSuppSlot, supplementMatchesFoodName, supplementNutritionEntry } from '../../lib/supplements/foodSync.ts';
import { productToFood, type Product } from '../../lib/barcode/product.ts';
import { search as searchFoods } from '../../lib/foods';
import { entryFromFood, foodName } from '../nutrition/foodEntry.ts';
import { afterTick, afterUntick, listAction, perDay, refilled, unitsPerTick } from '../../lib/supplements/stock.ts';
import { tickItem } from '../inventory/actions.ts';
import { blockDemoWrite } from '../../lib/dev/demoMode.ts';
import '../../components/layout/demoStrings.ts';
import { dayKeyOf, timeKeyOf } from '../nutrition/diary.ts';
import { startPatch, type StartWhen } from '../../lib/approxDate.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import { groupKeyOf } from '../../lib/supplements/shelf.ts';
import { stockPerDay, takeOf } from '../../lib/supplements/dose.ts';
import { nudgeForSupplement } from '../../lib/ripples/rules.ts';
import { startRippleTimer } from '../../lib/ripples/timers.ts';
import '../../lib/ripples/strings.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const stack = () => logService('supplements');
const inv = () => logService('inventory');
const done = () => logService('calendarCompletions');
const list = () => logService('shoppingList');
const foodLog = () => logService('foodLog');
const productsRepo = new Repo<Product>('products');

/** Build a Nutrition Diary entry for a food-linked supplement (reusing her past food log, saved product, food DB, or protein fallback). */
async function buildFoodForSupplement(s: SupplementStackItem, date: DateKey): Promise<Omit<FoodLogEntry, 'id' | 'createdAt' | 'updatedAt'> | null> {
  const time = timeKeyOf();
  const allFoods = await foodLog().list();
  const prev = latestMatchingFood(s, allFoods);
  const fromSupp = supplementNutritionEntry(s, date, time);
  if (fromSupp) {
    return prev ? { ...fromSupp, meal: prev.meal } : fromSupp;
  }
  if (prev) {
    return {
      date, time, meal: prev.meal, foodRef: prev.foodRef, name: prev.name, grams: prev.grams,
      ...(prev.unit ? { unit: prev.unit } : {}), ...(prev.pieces ? { pieces: prev.pieces } : {}),
      ...(prev.servings ? { servings: prev.servings } : {}), ...(prev.portionLabel ? { portionLabel: prev.portionLabel } : {}),
      nutrients: { ...prev.nutrients }, kcal: prev.kcal, source: 'repeat',
      ...(prev.quick ? { quick: prev.quick } : {}),
    };
  }
  const grams = s.dose > 0 && /^(g|gr|grams?|ml)$/i.test(s.doseUnit.trim()) ? Math.round(s.dose) : 30;
  const meal = mealForSuppSlot(slotOf(s));
  const saved = (await productsRepo.all().catch(() => [])).find((p) => !p.deletedAt && supplementMatchesFoodName(s.name, p.name));
  if (saved) {
    const f = productToFood(saved);
    return entryFromFood(f, grams, meal, date, time, saved.name);
  }
  if (!isFoodLikeSupplement(s.name)) return null;
  const hits = await searchFoods(s.name, 5).catch(() => []);
  const hit = hits.find((h) => supplementMatchesFoodName(s.name, h.food.en) || (h.food.hr ? supplementMatchesFoodName(s.name, h.food.hr) : false));
  if (hit) {
    const lang = i18n.language === 'hr' ? 'hr' : 'en';
    return entryFromFood(hit.food, grams, meal, date, time, foodName(hit.food, lang));
  }
  return fallbackProteinEntry(s, date, time);
}

/** When a food is logged in Nutrition Diary, tick any matching active supplement on that day. */
export async function syncSupplementsOnFoodAdded(entry: Pick<FoodLogEntry, 'name' | 'date'>): Promise<void> {
  try {
    const owned = (await stack().list()).filter((s) => !s.stoppedOn && isOwned(s) && supplementMatchesFoodName(s.name, entry.name));
    if (!owned.length) return;
    const rows = await takenOn(entry.date);
    for (const s of owned) {
      if (rows.some((r) => r.itemId === s.id)) continue;
      await tickOne(s, entry.date);
      await syncList(s);
    }
  } catch { /* non-blocking sync */ }
}

/** When a food is removed from Nutrition Diary, untick any matching supplement on that day if no other matching food remains. */
export async function syncSupplementsOnFoodRemoved(entry: Pick<FoodLogEntry, 'name' | 'date'>): Promise<void> {
  try {
    const owned = (await stack().list()).filter((s) => !s.stoppedOn && isOwned(s) && supplementMatchesFoodName(s.name, entry.name));
    if (!owned.length) return;
    const remaining = await foodLog().list(entry.date);
    const rows = await takenOn(entry.date);
    for (const s of owned) {
      if (matchingFoodEntries(s, remaining).length > 0) continue;
      const row = rows.find((r) => r.itemId === s.id);
      if (row) { await untickOne(s, row); await syncList(s); }
    }
  } catch { /* non-blocking sync */ }
}

/** Several undo handles as one. */
const all = (hs: UndoHandle[]): UndoHandle => ({ expiresAt: Math.min(...hs.map((h) => h.expiresAt)), undo: async () => (await Promise.all(hs.map((h) => h.undo()))).every(Boolean) });

const daily = (today: DateKey) => ({ kind: 'everyNDays', startDate: today, interval: 1 }) as const;
export const nameOf = (s: StarterItem, lang: string) => (lang === 'hr' ? s.hr : s.en);

/* ---------- ticking ---------- */
/** The completion rows (one per supplement per day) that count as "taken" on a day. */
export async function takenOn(date: DateKey): Promise<CalendarCompletion[]> {
  return (await done().list(date)).filter((r) => r.status === 'done');
}

/** The other records of the same shelf product (a twice-a-day supplement is a morning and an evening record), the record itself first. */
export async function siblingsOf(s: SupplementStackItem): Promise<SupplementStackItem[]> {
  const k = groupKeyOf(s);
  const rest = (await stack().list()).filter((x) => x.id !== s.id && !x.stoppedOn && !x.ranOutAt && groupKeyOf(x) === k);
  return [s, ...rest];
}

/** The counted pack behind a record: its own, or the one a record of the same product carries (ticking the evening dose counts down the morning record's pack). */
async function stockOf(s: SupplementStackItem): Promise<InventoryItem | undefined> {
  if (s.inventoryItemId) return inv().get(s.inventoryItemId);
  const owner = (await siblingsOf(s)).find((x) => x.inventoryItemId);
  return owner?.inventoryItemId ? inv().get(owner.inventoryItemId) : undefined;
}

/** Keep the shopping list in step with the count: add once when about a week is left, take the automatic entry off when the count is back up. */
export async function syncList(s: SupplementStackItem, quiet = false): Promise<void> {
  const it = await stockOf(s);
  if (!it) return;
  const entries = (await list().list()).filter((e) => e.inventoryItemId === it.id);
  const sibs = await siblingsOf(s);
  const act = listAction({ quantity: it.quantity, perDay: stockPerDay(sibs, it), listed: !!it.listedOn, onList: entries.length > 0 });
  if (act === 'add') {
    const r = await list().create({ name: s.name, checked: false, inventoryItemId: it.id, priceId: it.priceId, store: cheapestStore(it.priceId) ?? undefined, source: 'low-stock', kind: 'supplement' });
    await inv().update(it.id, { listedOn: dayKeyOf() });
    if (!quiet) useToast.getState().show(t('supp.listed', { name: suppLabel(s.name) }), r.undo);
  } else if (act === 'remove') {
    for (const e of entries) await list().remove(e.id);
    await inv().update(it.id, { listedOn: undefined, boughtOn: undefined });
  }
}

/** Tick one: one pill off the count (when counted). Returns the undo handles. */
async function tickOne(s: SupplementStackItem, date: DateKey): Promise<UndoHandle[]> {
  const hs: UndoHandle[] = [];
  const it = await stockOf(s);
  let linked: string | undefined;
  let amount = 1;
  if (it) {
    const next = afterTick(it.quantity, takeOf(s, it));
    if (next.counted) { hs.push((await inv().update(it.id, { quantity: next.quantity })).undo); linked = it.id; amount = it.quantity - next.quantity; }
  }
  hs.push((await done().create({ itemId: s.id, date, status: 'done', completedAt: new Date().toISOString(), linkedLogId: linked, ...(amount !== 1 ? { amount } : {}) })).undo);
  return hs;
}

/** Untick one: the pill goes back on the count if the tick took one. */
async function untickOne(s: SupplementStackItem, row: CalendarCompletion): Promise<UndoHandle[]> {
  const hs: UndoHandle[] = [(await done().remove(row.id)).undo];
  const it = await stockOf(s);
  if (it) {
    const q = afterUntick(it.quantity, !!row.linkedLogId, row.amount ?? 1);
    if (q !== it.quantity) hs.push((await inv().update(it.id, { quantity: q })).undo);
  }
  return hs;
}

/** One tap on a row: tick, or untick when already ticked. Syncs food-linked supplements (e.g. protein powders) two-way with Nutrition Diary. */
export async function toggle(s: SupplementStackItem, date: DateKey): Promise<void> {
  try {
    const row = (await takenOn(date)).find((r) => r.itemId === s.id);
    const dayFoods = await foodLog().list(date);
    const todaysFoods = matchingFoodEntries(s, dayFoods);
    let tickedNow = false;
    if (row || todaysFoods.length > 0) {
      if (row) await untickOne(s, row);
      for (const f of todaysFoods) await foodLog().remove(f.id);
    } else {
      await tickOne(s, date);
      const entry = await buildFoodForSupplement(s, date);
      if (entry) await foodLog().create(entry);
      tickedNow = true;
    }
    await syncList(s);
    if (tickedNow && date === dayKeyOf()) {
      const nudge = nudgeForSupplement(s.name, dayFoods);
      if (nudge) {
        if (nudge.timerKind && nudge.timerMinutes) startRippleTimer(nudge.timerKind, nudge.timerMinutes);
        useToast.getState().show(t(nudge.key, nudge.params));
      }
    }
  } catch { fail(); }
}

/** "All taken" for one group, with Undo (the toast and the button). */
export async function setGroup(group: string, items: SupplementStackItem[], date: DateKey, on: boolean): Promise<void> {
  try {
    const rows = await takenOn(date);
    const dayFoods = await foodLog().list(date);
    const hs: UndoHandle[] = [];
    const touched: SupplementStackItem[] = [];
    for (const s of items) {
      const row = rows.find((r) => r.itemId === s.id);
      const matchedFoods = matchingFoodEntries(s, dayFoods);
      if (on && !row) {
        hs.push(...(await tickOne(s, date)));
        if (matchedFoods.length === 0) {
          const entry = await buildFoodForSupplement(s, date);
          if (entry) hs.push((await foodLog().create(entry)).undo);
        }
        touched.push(s);
      }
      if (!on && (row || matchedFoods.length > 0)) {
        if (row) hs.push(...(await untickOne(s, row)));
        for (const f of matchedFoods) hs.push((await foodLog().remove(f.id)).undo);
        touched.push(s);
      }
    }
    if (!hs.length) return;
    for (const s of touched) await syncList(s, true);
    const h = all(hs);
    const undo: UndoHandle = { expiresAt: h.expiresAt, undo: async () => { const ok = await h.undo(); for (const s of touched) await syncList(s, true).catch(() => undefined); return ok; } };
    if (on) useToast.getState().show(t('supp.allToast', { group }), undo);
  } catch { fail(); }
}

/* ---------- editing ---------- */
export interface Form { name: string; dose: number; doseUnit: string; slot: Slot; count: number | null; pack: number | null; /** when she started it (an approximate start is fine); absent = unchanged / today for a new one */ start?: StartWhen }

/** Create or change the counted stock behind an item (none when the count is empty). */
async function saveStock(s: SupplementStackItem, f: Pick<Form, 'count' | 'pack'> & { stockUnit?: 'pcs' | 'g' }, priceId?: string): Promise<UndoHandle[]> {
  const hs: UndoHandle[] = [];
  const it = await stockOf(s);
  if (f.count === null) {
    if (it) { hs.push((await inv().remove(it.id)).undo); hs.push(...(await Promise.all((await list().list()).filter((e) => e.inventoryItemId === it.id).map(async (e) => (await list().remove(e.id)).undo)))); hs.push((await stack().update(s.id, { inventoryItemId: undefined })).undo); }
    return hs;
  }
  const pack = f.pack ?? (it?.packSize ?? f.count);
  if (it) {
    const restocked = f.count > it.quantity;
    hs.push((await inv().update(it.id, { quantity: f.count, packSize: pack, ...(restocked ? { boughtOn: undefined } : {}), name: s.name, unit: f.stockUnit ?? it.unit ?? 'pcs' })).undo);
  } else {
    const r = await inv().create({ kind: 'supplement', name: s.name, quantity: f.count, unit: f.stockUnit ?? 'pcs', packSize: pack, supplementId: s.id, priceId, prices: [], addedOn: dayKeyOf() });
    hs.push(r.undo);
    hs.push((await stack().update(s.id, { inventoryItemId: r.record.id })).undo);
  }
  return hs;
}

export async function saveItem(
  existing: SupplementStackItem | null,
  f: Form,
  extra: { reason?: string; priceId?: string; form?: string; scoopG?: number; actives?: { name: string; amount: number; unit: string }[]; kcalPer100?: number; proteinPer100?: number; carbsPer100?: number; fatPer100?: number } = {},
): Promise<void> {
  try {
    const hs: UndoHandle[] = [];
    let s: SupplementStackItem;
    const nutrition = {
      ...(extra.kcalPer100 != null && extra.kcalPer100 > 0 ? { kcalPer100: extra.kcalPer100 } : {}),
      ...(extra.proteinPer100 != null && extra.proteinPer100 >= 0 ? { proteinPer100: extra.proteinPer100 } : {}),
      ...(extra.carbsPer100 != null && extra.carbsPer100 >= 0 ? { carbsPer100: extra.carbsPer100 } : {}),
      ...(extra.fatPer100 != null && extra.fatPer100 >= 0 ? { fatPer100: extra.fatPer100 } : {}),
    };
    const fields = { name: f.name.trim(), dose: f.dose, doseUnit: f.doseUnit, ...slotFields(f.slot), ...(extra.actives?.length ? { actives: extra.actives } : {}), ...nutrition };
    const sp = f.start ? startPatch(f.start, dayKeyOf()) : null;
    if (existing) {
      const r = await stack().update(existing.id, { ...fields, ...(sp ? { startedOn: sp.exact, startWhen: sp.startWhen } : {}) } as never); s = r.record; hs.push(r.undo);
    } else {
      const r = await stack().create({ ...fields, ...(extra.form ? { form: extra.form } : {}), ...(extra.scoopG ? { scoopG: extra.scoopG } : {}), schedule: daily(dayKeyOf()), reason: extra.reason, basis: 'self', startedOn: sp?.exact ?? dayKeyOf(), ...(sp?.startWhen ? { startWhen: sp.startWhen } : {}), pregnancySafe: null } as never);
      s = r.record; hs.push(r.undo);
    }
    hs.push(...(await saveStock(s, f, extra.priceId ?? (existing ? (await stockOf(existing))?.priceId : undefined))));
    await syncList((await stack().get(s.id)) ?? s);
    useToast.getState().show(t(existing ? 'supp.saved' : 'supp.added', { name: suppLabel(s.name) }), all(hs));
  } catch { fail(); }
}

/**
 * One-tap add of a recommendation (guide or DNA): it becomes hers and lands in its timing group; the dose is left to her.
 * A guide item an older version pre-filled (stable id) is claimed in place (`ownedOn`), so its earlier ticks stay with it.
 */
export async function addSuggestion(o: { name: string; dose?: number; doseUnit?: string; slot: Slot; reason: string; pack?: number; priceId?: string; form?: string; scoopG?: number }): Promise<void> {
  if (o.reason.startsWith('dna:') && blockDemoWrite()) { useToast.getState().show(t('demoDna.blocked')); return; } // never save anything derived from the synthetic demo DNA
  const form: Form = { name: o.name, dose: o.dose ?? 0, doseUnit: o.doseUnit ?? 'mg', slot: o.slot, count: null, pack: null };
  const seed = o.reason.startsWith('guide:') ? await stack().get(starterId(o.reason.slice(6))).catch(() => undefined) : undefined;
  if (seed && !seed.stoppedOn && !seed.ownedOn) {
    try {
      const r = await stack().update(seed.id, { name: form.name, dose: form.dose, doseUnit: form.doseUnit, ...slotFields(o.slot), ownedOn: dayKeyOf(), startedOn: dayKeyOf() });
      useToast.getState().show(t('supp.added', { name: suppLabel(form.name) }), r.undo);
    } catch { fail(); }
    return;
  }
  await saveItem(null, form, { reason: o.reason, priceId: o.priceId, form: o.form, scoopG: o.scoopG });
}

export async function removeItem(s: SupplementStackItem): Promise<void> {
  try {
    const hs: UndoHandle[] = [(await stack().remove(s.id)).undo];
    const it = await stockOf(s);
    if (it) {
      hs.push((await inv().remove(it.id)).undo);
      for (const e of (await list().list()).filter((x) => x.inventoryItemId === it.id)) hs.push((await list().remove(e.id)).undo);
    }
    useToast.getState().show(t('supp.removed', { name: suppLabel(s.name) }), all(hs));
  } catch { fail(); }
}

/** After buying: the count goes up by the last pack size, one tap. */
export async function refill(s: SupplementStackItem): Promise<void> {
  try {
    const it = await stockOf(s);
    if (!it) return;
    const r = await inv().update(it.id, { quantity: refilled(it), boughtOn: undefined });
    await syncList(s, true);
    useToast.getState().show(t('supp.refilled', { name: suppLabel(s.name) }), r.undo);
  } catch { fail(); }
}

export { DNA_SUGGESTION, doseText };

/* ---------- supplements shopping list (same store as the food list, kind 'supplement') ---------- */
export async function addToSuppList(name: string, note?: string): Promise<void> {
  try {
    const r = await list().create({ name: name.trim(), note: note?.trim() || undefined, checked: false, kind: 'supplement', source: 'manual' });
    useToast.getState().show(t('inv.listAdded', { name: suppLabel(r.record.name) }), r.undo);
  } catch { fail(); }
}

/** "Got it": a low-stock entry takes the existing bought path (the row offers the refill); otherwise it becomes a supplement in the stack, one Undo reverses both. */
export async function gotIt(item: ShoppingItem): Promise<void> {
  if (item.source === 'low-stock') return tickItem(item);
  try {
    const usedAll = (await stack().list()).filter((x) => x.ranOutAt && x.name.trim().toLowerCase() === item.name.trim().toLowerCase());
    const used = usedAll[0];
    const made = used ? { undo: all(await Promise.all(usedAll.map(async (x) => (await stack().update(x.id, { ranOutAt: undefined })).undo))) } : await stack().create({ name: item.name, dose: 0, doseUnit: 'mg', ...slotFields('morning'), schedule: daily(dayKeyOf()), reason: 'self', basis: 'self', startedOn: dayKeyOf(), pregnancySafe: null } as never);
    const gone = await list().remove(item.id);
    useToast.getState().show(t('supp.added', { name: suppLabel(item.name) }), all([made.undo, gone.undo]));
  } catch { fail(); }
}

/** Low-stock supplement entries made before the list had a `kind`: mark them so they show on the Supplements list only. Cheap; safe to repeat. */
export async function migrateSuppListKinds(): Promise<void> {
  try {
    const suppStock = new Set((await inv().list()).filter((i) => i.kind === 'supplement').map((i) => i.id));
    for (const e of await list().list()) if (!e.kind && e.inventoryItemId && suppStock.has(e.inventoryItemId)) await list().update(e.id, { kind: 'supplement' });
  } catch { /* locked or no storage: next time */ }
}


/* ---------- the shelf: one product = all its records ---------- */
export interface ProductForm {
  name: string; brand: string; form: string | null;
  /** the amount of one serving ("2 capsules"); `doseTouched` false keeps each record's own dose as it is */
  dose: number; doseUnit: string; doseTouched: boolean;
  /** an amount per time of day ("Morning 2 capsules, Evening 1 capsule"); a slot without one uses `dose` */
  doses?: Partial<Record<Slot, { dose: number; unit: string }>>;
  slots: Slot[];
  count: number | null; pack: number | null;
  actives: { name: string; amount: number; unit: string }[];
  paoMonths: number | null; bestBefore: string; note: string; barcode?: string;
  /** a powder: grams in one scoop; its stock is then counted in grams (`count` and `pack` are grams) */
  scoopG?: number | null;
  kcalPer100?: number | null;
  proteinPer100?: number | null;
  carbsPer100?: number | null;
  fatPer100?: number | null;
  start?: StartWhen;
}

/**
 * Save a shelf product: one record per chosen time of day. Records of the product are updated in place, a time of day added gets a new record,
 * a time of day taken off is STOPPED (kept for history and the report), never deleted. Every record of the product gets the same `groupKey`
 * (so a rename keeps them together). One Undo reverses everything.
 */
export async function saveProduct(existing: { key: string; records: SupplementStackItem[]; primary: SupplementStackItem } | null, f: ProductForm, extra: { reason?: string; priceId?: string } = {}): Promise<void> {
  try {
    const hs: UndoHandle[] = [];
    const today = dayKeyOf();
    const key = existing?.key ?? `g-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const sp = f.start ? startPatch(f.start, today) : null;
    const shared = {
      name: f.name.trim(), brand: f.brand.trim() || undefined, form: f.form ?? undefined, actives: f.actives.length ? f.actives : undefined,
      paoMonths: f.paoMonths ?? undefined, bestBefore: f.bestBefore || undefined, note: f.note.trim() || undefined, barcode: f.barcode || undefined, groupKey: key, scoopG: f.scoopG && f.scoopG > 0 ? f.scoopG : undefined,
      kcalPer100: f.kcalPer100 && f.kcalPer100 > 0 ? f.kcalPer100 : undefined,
      proteinPer100: f.proteinPer100 != null && f.proteinPer100 >= 0 ? f.proteinPer100 : undefined,
      carbsPer100: f.carbsPer100 != null && f.carbsPer100 >= 0 ? f.carbsPer100 : undefined,
      fatPer100: f.fatPer100 != null && f.fatPer100 >= 0 ? f.fatPer100 : undefined,
    };
    const made: SupplementStackItem[] = [];
    for (const slot of f.slots) {
      const rec = existing?.records.find((r) => slotOf(r) === slot);
      if (rec) {
        const r = await stack().update(rec.id, { ...shared, ...(f.doseTouched ? { dose: f.doses?.[slot]?.dose ?? f.dose, doseUnit: f.doses?.[slot]?.unit ?? f.doseUnit } : {}), ...(sp ? { startedOn: sp.exact, startWhen: sp.startWhen } : {}) } as never);
        hs.push(r.undo); made.push(r.record);
      } else {
        const base = existing?.primary;
        const r = await stack().create({ ...shared, dose: f.doses?.[slot]?.dose ?? f.dose, doseUnit: f.doses?.[slot]?.unit ?? f.doseUnit, ...slotFields(slot), schedule: daily(today), reason: extra.reason ?? base?.reason ?? 'self', basis: 'self', startedOn: sp?.exact ?? today, ...(sp?.startWhen ? { startWhen: sp.startWhen } : {}), pregnancySafe: base?.pregnancySafe ?? null } as never);
        hs.push(r.undo); made.push(r.record);
      }
    }
    for (const rec of existing?.records ?? []) if (!f.slots.includes(slotOf(rec))) hs.push((await stack().update(rec.id, { stoppedOn: today, groupKey: key } as never)).undo);
    const owner = made.find((r) => r.inventoryItemId) ?? existing?.records.find((r) => r.inventoryItemId) ?? made[0];
    if (owner) hs.push(...(await saveStock((await stack().get(owner.id)) ?? owner, { ...f, stockUnit: f.form === 'powder' && f.doseUnit === 'g' ? 'g' : 'pcs' }, extra.priceId ?? (await stockOf(owner))?.priceId)));
    if (made[0]) await syncList((await stack().get(made[0].id)) ?? made[0]);
    // If any saved record with kcalPer100 is already ticked today, immediately reflect its calories in today's Nutrition Diary
    const takenToday = await takenOn(today);
    const todaysFoods = await foodLog().list(today);
    for (const rec of made) {
      if (!(rec.kcalPer100 && rec.kcalPer100 > 0)) continue;
      if (!takenToday.some((r) => r.itemId === rec.id)) continue;
      const entry = supplementNutritionEntry(rec, today, timeKeyOf());
      if (!entry) continue;
      const existingFood = matchingFoodEntries(rec, todaysFoods)[0];
      if (existingFood) {
        hs.push((await foodLog().update(existingFood.id, { name: entry.name, grams: entry.grams, kcal: entry.kcal, nutrients: entry.nutrients })).undo);
      } else {
        hs.push((await foodLog().create(entry)).undo);
      }
    }
    useToast.getState().show(t(existing ? 'supp.saved' : 'supp.added', { name: suppLabel(shared.name) }), all(hs));
  } catch { fail(); }
}

/** Take a whole shelf product off: every record of it, its counted stock and the list entries; one Undo. */
export async function removeProduct(records: SupplementStackItem[]): Promise<void> {
  try {
    const hs: UndoHandle[] = [];
    const seen = new Set<string>();
    for (const s of records) {
      hs.push((await stack().remove(s.id)).undo);
      const it = await stockOf(s);
      if (it && !seen.has(it.id)) {
        seen.add(it.id);
        hs.push((await inv().remove(it.id)).undo);
        for (const e of (await list().list()).filter((x) => x.inventoryItemId === it.id)) hs.push((await list().remove(e.id)).undo);
      }
    }
    useToast.getState().show(t('supp.removed', { name: suppLabel(records[0].name) }), all(hs));
  } catch { fail(); }
}
