import i18n from '../../i18n';
import { logService, useToast, type UndoHandle } from '../../lib/log';
import type { InventoryItem, MealSlot, ShoppingItem, SupplementStackItem, TeaMeta } from '../../lib/db/entities.ts';
import { defaultTeaStock, inferTeaMeta, TEA_DEFAULTS } from '../../lib/teas/catalog.ts';
import { teaVitaminNotes } from '../../lib/teas/interactions.ts';
import { dayKey, timeKey } from '../water/water.ts';
import { caffeineHeadsUp } from '../sleep/caffeineHint.ts';
import { nudgeForTea } from '../../lib/ripples/rules.ts';
import { startRippleTimer } from '../../lib/ripples/timers.ts';
import '../../lib/ripples/strings.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));

const WATER_PREF_KEY = 'wellbee:tea-count-water';

export function getTeaCountsWater(): boolean {
  try {
    const v = localStorage.getItem(WATER_PREF_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}

export function setTeaCountsWater(on: boolean): void {
  try { localStorage.setItem(WATER_PREF_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}

const combineUndos = (hs: UndoHandle[]): UndoHandle => ({
  expiresAt: Math.min(...hs.map((h) => h.expiresAt)),
  undo: async () => {
    let ok = true;
    for (const h of [...hs].reverse()) ok = (await h.undo()) && ok;
    return ok;
  },
});

function slotForNow(): MealSlot {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

export interface NewTeaInput {
  name: string;
  brand?: string;
  quantity?: number;
  unit?: string;
  barcode?: string;
  tea?: Partial<TeaMeta>;
}

export async function addTea(input: NewTeaInput): Promise<InventoryItem | undefined> {
  const clean = input.name.trim();
  if (!clean) return undefined;
  try {
    const inferred = inferTeaMeta(clean, input.tea?.teaType);
    const merged: TeaMeta = { ...inferred, ...input.tea };
    const defStock = defaultTeaStock(merged.form);
    const r = await logService('inventory').create({
      kind: 'tea',
      name: clean,
      brand: input.brand?.trim() || undefined,
      barcode: input.barcode?.trim() || undefined,
      quantity: input.quantity ?? defStock.quantity,
      unit: input.unit ?? defStock.unit,
      location: 'pantry',
      addedOn: dayKey(),
      prices: [],
      tea: merged,
    });
    useToast.getState().show(t('tea.added', { name: r.record.name }), r.undo);
    return r.record;
  } catch {
    fail();
    return undefined;
  }
}

export async function updateTea(item: InventoryItem, patch: Partial<InventoryItem>): Promise<void> {
  try {
    const r = await logService('inventory').update(item.id, patch);
    useToast.getState().show(t('tea.saved'), r.undo);
  } catch {
    fail();
  }
}

export async function toggleTeaFavorite(item: InventoryItem): Promise<void> {
  const current = item.tea ?? inferTeaMeta(item.name);
  try {
    await logService('inventory').update(item.id, {
      tea: { ...current, favorite: !current.favorite },
    });
  } catch {
    fail();
  }
}

export async function removeTea(item: InventoryItem): Promise<void> {
  try {
    const r = await logService('inventory').remove(item.id);
    useToast.getState().show(t('tea.removed', { name: item.name }), r.undo);
  } catch {
    fail();
  }
}

/**
 * 1-tap "Brewed a cup":
 * 1. Logs the cup in `foodLog` (with caffeine mg + `tea:<id>` portionLabel so Caffeine Cutoff, Sleep, Mood, and AI Coach see it)
 * 2. Optionally adds cup ml (default 250 ml) to `waterLog`
 * 3. Decrements stock (1 bag/pc or `perCupG` g)
 * Returns `{ ranOut: true }` if stock just hit 0 so the UI can offer adding it to Tea Wishlist.
 */
export async function brewTeaCup(
  item: InventoryItem,
  opts: { date?: string; countWater?: boolean; supplements?: readonly Pick<SupplementStackItem, 'name'>[] } = {},
): Promise<{ ranOut: boolean }> {
  const meta = item.tea ?? inferTeaMeta(item.name);
  const defaults = TEA_DEFAULTS[meta.teaType];
  const cupMl = meta.cupMl && meta.cupMl > 0 ? meta.cupMl : 250;
  const caffMg = meta.caffeine === 'none' ? 0 : (meta.caffeineMg ?? defaults.caffeineMg);
  const kcal = meta.teaType === 'matcha' ? 10 : 0;
  const date = opts.date ?? dayKey();
  const time = timeKey();
  const countWater = opts.countWater ?? getTeaCountsWater();

  const undos: UndoHandle[] = [];
  let ranOut = false;

  try {
    // 1. Food/drink log entry (0 kcal except matcha, carries caffeine mg for Sleep/Caffeine cutoff & Diary)
    const foodEntry = {
      date,
      time,
      meal: slotForNow(),
      foodRef: { kind: 'custom' as const },
      name: item.brand ? `${item.name} (${item.brand})` : item.name,
      grams: cupMl,
      portionLabel: `tea:${item.id}`,
      nutrients: { caffeine: caffMg },
      kcal,
      source: 'manual' as const,
    };
    const foodRes = await logService('foodLog').create(foodEntry);
    undos.push(foodRes.undo);

    // 2. Water sync
    if (countWater) {
      const waterRes = await logService('waterLog').create({ date, time, ml: cupMl });
      undos.push(waterRes.undo);
    }

    // 3. Decrement tea stock
    if (item.quantity > 0) {
      const dec = item.unit === 'g' ? (meta.perCupG ?? defaults.perCupG) : 1;
      const nextQty = Math.max(0, Math.round((item.quantity - dec) * 10) / 10);
      const invRes = await logService('inventory').update(item.id, { quantity: nextQty });
      undos.push(invRes.undo);
      if (nextQty <= 0) ranOut = true;
    }

    // Build calm toast with optional caffeine cutoff or vitamin spacing hint
    let msg = countWater
      ? t('tea.brewedWater', { name: item.name, ml: cupMl })
      : t('tea.brewed', { name: item.name });

    const caffHint = caffMg > 0 ? caffeineHeadsUp([{ date, time, name: item.name, nutrients: { caffeine: caffMg } }]) : undefined;
    const teaNudge = nudgeForTea(item.name, meta.teaType, opts.supplements ?? []);
    if (teaNudge?.timerKind && teaNudge.timerMinutes) {
      startRippleTimer(teaNudge.timerKind, teaNudge.timerMinutes);
    }
    if (caffHint) {
      msg = `${msg}. ${caffHint}`;
    } else if (opts.supplements?.length) {
      const notes = teaVitaminNotes(item, opts.supplements);
      const spaceNote = notes.find((n) => n.severity === 'space');
      if (spaceNote) {
        msg = `${msg} · ${t(spaceNote.key, { names: spaceNote.supplements.join(', ') })}`;
      } else if (teaNudge) {
        msg = `${msg} · ${t(teaNudge.key, teaNudge.params)}`;
      }
    } else if (teaNudge) {
      msg = `${msg} · ${t(teaNudge.key, teaNudge.params)}`;
    }

    useToast.getState().show(msg, combineUndos(undos));
    return { ranOut };
  } catch {
    fail();
    return { ranOut: false };
  }
}

export async function addTeaToWishlist(name: string, note?: string): Promise<void> {
  const clean = name.trim();
  if (!clean) return;
  try {
    const r = await logService('shoppingList').create({
      name: clean,
      kind: 'tea',
      note: note?.trim() || undefined,
      checked: false,
      source: 'manual',
    });
    useToast.getState().show(t('tea.wishlistAdded', { name: clean }), r.undo);
  } catch {
    fail();
  }
}

/** Tick a tea on the wishlist -> moves it straight onto My tea shelf with 1-tap Undo. */
export async function buyTeaFromWishlist(item: ShoppingItem): Promise<void> {
  try {
    const meta = inferTeaMeta(item.name);
    const stock = defaultTeaStock(meta.form);
    const created = await logService('inventory').create({
      kind: 'tea',
      name: item.name.trim(),
      quantity: item.quantity ?? stock.quantity,
      unit: item.unit ?? stock.unit,
      location: 'pantry',
      addedOn: dayKey(),
      prices: [],
      note: item.note,
      tea: meta,
    });
    const removed = await logService('shoppingList').remove(item.id);
    useToast.getState().show(t('tea.wishlistBought', { name: item.name }), combineUndos([created.undo, removed.undo]));
  } catch {
    fail();
  }
}

export async function moveTeaToWishlist(item: InventoryItem): Promise<void> {
  try {
    const label = item.brand ? `${item.name} (${item.brand})` : item.name;
    const added = await logService('shoppingList').create({
      name: label,
      kind: 'tea',
      note: item.tea?.origin || undefined,
      checked: false,
      source: 'low-stock',
    });
    const removed = await logService('inventory').remove(item.id);
    useToast.getState().show(t('tea.wishlistAdded', { name: item.name }), combineUndos([added.undo, removed.undo]));
  } catch {
    fail();
  }
}

export async function removeTeaFromWishlist(item: ShoppingItem): Promise<void> {
  try {
    const r = await logService('shoppingList').remove(item.id);
    useToast.getState().show(t('tea.removed', { name: item.name }), r.undo);
  } catch {
    fail();
  }
}
