import i18n from '../../i18n';
import { logCreate, logRemove, logService, logUpdate, useToast, type UndoHandle } from '../../lib/log';
import type { FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import { displayName, type NewFoodEntry } from './diary.ts';
import { movePatch } from './entryEdit.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { caffeineHeadsUp } from '../sleep/caffeineHint.ts';
import { syncSupplementsOnFoodAdded, syncSupplementsOnFoodRemoved } from '../supplements/actions.ts';
import './strings.ts';
import './diaryStrings.ts';

/** Log one entry with the friendly "Added · Undo" toast. */
export async function logFood(e: NewFoodEntry, message?: string) {
  const base = message ?? i18n.t('food.added', { name: e.source === 'eating-out' ? e.name : displayName(e.name, e.foodRef?.kind === 'food' ? e.foodRef.id : undefined) });
  const hint = caffeineHeadsUp([e]);
  const rec = await logCreate('foodLog', e as Parameters<typeof logCreate<'foodLog'>>[1], hint ? `${base}. ${hint}` : base);
  if (rec) void syncSupplementsOnFoodAdded(rec);
  return rec;
}

/** Log several entries as one action: one toast, one Undo that reverses all of them. */
export async function logFoods(list: NewFoodEntry[], message: string): Promise<FoodLogEntry[]> {
  if (list.length === 1) { const r = await logFood(list[0], message); return r ? [r] : []; }
  const hint = caffeineHeadsUp(list);
  if (hint) message = `${message}. ${hint}`;
  const svc = logService('foodLog');
  const results: Awaited<ReturnType<typeof svc.create>>[] = [];
  try { for (const e of list) results.push(await svc.create(e)); } catch { useToast.getState().show(i18n.t('log.error')); }
  if (!results.length) return [];
  const undo: UndoHandle = { expiresAt: Math.min(...results.map((r) => r.undo.expiresAt)), undo: async () => (await Promise.all(results.map((r) => r.undo.undo()))).every(Boolean) };
  useToast.getState().show(message, undo);
  for (const r of results) void syncSupplementsOnFoodAdded(r.record);
  return results.map((r) => r.record);
}

/** Move an entry to another meal: "Moved to Snacks · Undo". Resolves false when nothing moved. */
export async function moveEntry(e: FoodLogEntry, meal: MealSlot): Promise<boolean> {
  const patch = movePatch(e, meal);
  if (!patch) return false;
  return logUpdate('foodLog', e.id, patch, i18n.t('food.moved', { meal: i18n.t(`food.meal.${meal}`) }));
}

/** Remove an entry (soft delete) with the Undo toast; no confirm dialog. */
export async function removeEntry(id: string) {
  const existing = await logService('foodLog').get(id).catch(() => undefined);
  await logRemove('foodLog', id, i18n.t('food.removed'));
  if (existing) void syncSupplementsOnFoodRemoved(existing);
}
