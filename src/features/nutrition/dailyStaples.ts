import { useEffect, useMemo, useState } from 'react';
import i18n from '../../i18n';
import type { CalendarCompletion, DateKey, FoodLogEntry } from '../../lib/db/entities.ts';
import { Repo } from '../../lib/db/repo.ts';
import { getFood } from '../../lib/foods';
import { onRemoteApplied } from '../../lib/sync/engine.ts';
import { logService, useToast, type UndoHandle } from '../../lib/log';
import { DAILY_STAPLES, entriesOfStaple, piecesLogged, stapleRecordId, stapleStates, type StapleDef, type StapleRecord, type StapleState } from '../../lib/dailyStaples.ts';
import { logFood } from './actions.ts';
import { entryFromFood, foodName } from './foodEntry.ts';
import { timeKeyOf } from './diary.ts';
import './stapleStrings.ts';

const recs = new Repo<StapleRecord>('settings');
const CHANGED = 'wellbee-staples';
const lang = () => (i18n.language === 'hr' ? 'hr' : 'en');

export async function loadStapleRecords(): Promise<StapleRecord[]> {
  try { return (await recs.all()).filter((r) => r.id.startsWith('staple:') && !r.deletedAt); } catch { return []; /* locked */ }
}

/** The staples with their saved choice (on/off, pieces a day). Reloads when Settings changes one. */
export function useStapleStates(): StapleState[] {
  const [records, setRecords] = useState<StapleRecord[]>([]);
  useEffect(() => {
    const load = () => void loadStapleRecords().then(setRecords);
    load();
    window.addEventListener(CHANGED, load);
    const off = onRemoteApplied((stores) => { if (stores.has('settings')) load(); }); // a change from the other device
    return () => { window.removeEventListener(CHANGED, load); off(); };
  }, []);
  return useMemo(() => stapleStates(records), [records]);
}

/** Save the choice (on/off, pieces, optional custom label). Returns an Undo handle back to the previous state. */
export async function saveStaple(def: StapleDef, patch: Partial<Pick<StapleRecord, 'on' | 'pieces' | 'label'>>, message?: string): Promise<void> {
  try {
    const id = stapleRecordId(def.key);
    const prev = await recs.get(id);
    const cur = stapleStates(prev ? [prev] : []).find((s) => s.def.key === def.key);
    const prevOn = cur?.on ?? def.defaultOn;
    const prevPieces = cur?.pieces ?? def.defaultPieces;
    const prevLabel = prev?.label;
    const next = await recs.put({
      ...(prev ?? {}),
      id,
      staple: def.key,
      on: patch.on ?? prevOn,
      pieces: patch.pieces ?? prevPieces,
      ...(patch.label !== undefined ? { label: patch.label.trim() || undefined } : {}),
      ...(def.custom ? { custom: true, foodId: def.foodId, meal: def.meal, pieceGrams: def.pieceGrams } : {}),
      at: new Date().toISOString(),
    } as never);
    window.dispatchEvent(new Event(CHANGED));
    if (message) {
      const expiresAt = Date.now() + 6000;
      useToast.getState().show(message, { expiresAt, undo: async () => {
        if (Date.now() > expiresAt) return false;
        await recs.put({ ...next, on: prevOn, pieces: prevPieces, label: prevLabel, at: new Date().toISOString() } as never);
        window.dispatchEvent(new Event(CHANGED));
        return true;
      } });
    }
  } catch { useToast.getState().show(i18n.t('log.error')); }
}

/** Add a user-defined daily tick (optionally linked to a food in the DB so calories & vitamins count). */
export async function addCustomStaple(input: { label: string; foodId?: string; pieceGrams?: number; pieces?: number }): Promise<void> {
  const label = input.label.trim();
  if (!label) return;
  try {
    const key = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const id = stapleRecordId(key);
    await recs.put({
      id,
      staple: key,
      on: true,
      pieces: Math.max(1, Math.min(10, Math.round(input.pieces ?? 1))),
      custom: true,
      label,
      ...(input.foodId ? { foodId: input.foodId, meal: 'snack' as const, pieceGrams: input.pieceGrams && input.pieceGrams > 0 ? input.pieceGrams : 10 } : {}),
      at: new Date().toISOString(),
    } as never);
    window.dispatchEvent(new Event(CHANGED));
    useToast.getState().show(i18n.t('staples.added', { name: label }));
  } catch { useToast.getState().show(i18n.t('log.error')); }
}

const busy = new Set<string>();
/**
 * The one tap. Not ticked: log the usual amount as a food entry in the staple's meal (Added · Undo), or a calendar completion if non-food.
 * Ticked: remove that day's entries (Removed · Undo).
 */
export async function toggleStaple(def: StapleDef, pieces: number, date: DateKey, entries: readonly FoodLogEntry[], completions: readonly CalendarCompletion[] = []): Promise<void> {
  if (busy.has(def.key)) return;
  busy.add(def.key);
  try {
    const label = lang() === 'hr' ? def.hr : def.en;
    if (def.foodId) {
      const mine = entriesOfStaple(entries, def);
      if (mine.length === 0) {
        const food = await getFood(def.foodId);
        if (!food) { useToast.getState().show(i18n.t('log.error')); return; }
        const name = foodName(food, lang());
        await logFood(entryFromFood(food, Math.round(pieces * def.pieceGrams * 10) / 10, def.meal, date, timeKeyOf(), name, undefined, 'manual', pieces),
          i18n.t('staples.added', { name: label }));
        return;
      }
      const svc = logService('foodLog');
      const results: Awaited<ReturnType<typeof svc.remove>>[] = [];
      for (const e of mine) results.push(await svc.remove(e.id));
      const undo: UndoHandle = { expiresAt: Math.min(...results.map((r) => r.undo.expiresAt)), undo: async () => (await Promise.all(results.map((r) => r.undo.undo()))).every(Boolean) };
      useToast.getState().show(i18n.t('staples.removed', { name: label }), undo);
      return;
    }
    const compSvc = logService('calendarCompletions');
    const itemId = stapleRecordId(def.key);
    const existing = completions.filter((c) => !c.deletedAt && c.itemId === itemId && c.status === 'done');
    if (existing.length === 0) {
      const r = await compSvc.create({ date, itemId, status: 'done', at: new Date().toISOString() } as never);
      useToast.getState().show(i18n.t('staples.added', { name: label }), r.undo);
    } else {
      const results: Awaited<ReturnType<typeof compSvc.remove>>[] = [];
      for (const c of existing) results.push(await compSvc.remove(c.id));
      const undo: UndoHandle = { expiresAt: Math.min(...results.map((r) => r.undo.expiresAt)), undo: async () => (await Promise.all(results.map((r) => r.undo.undo()))).every(Boolean) };
      useToast.getState().show(i18n.t('staples.removed', { name: label }), undo);
    }
  } catch { useToast.getState().show(i18n.t('log.error')); } finally { busy.delete(def.key); }
}

export { DAILY_STAPLES, entriesOfStaple, piecesLogged };
