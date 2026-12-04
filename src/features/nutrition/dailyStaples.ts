import { useEffect, useMemo, useState } from 'react';
import i18n from '../../i18n';
import type { DateKey, FoodLogEntry } from '../../lib/db/entities.ts';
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

/** Save the choice (on/off, pieces). Returns an Undo handle back to the previous state. */
export async function saveStaple(def: StapleDef, patch: Partial<Pick<StapleRecord, 'on' | 'pieces'>>, message?: string): Promise<void> {
  try {
    const id = stapleRecordId(def.key);
    const prev = await recs.get(id);
    const cur = stapleStates(prev ? [prev] : []).find((s) => s.def.key === def.key)!;
    const next = await recs.put({ ...(prev ?? {}), id, staple: def.key, on: patch.on ?? cur.on, pieces: patch.pieces ?? cur.pieces, at: new Date().toISOString() } as never);
    window.dispatchEvent(new Event(CHANGED));
    if (message) {
      const expiresAt = Date.now() + 6000;
      useToast.getState().show(message, { expiresAt, undo: async () => {
        if (Date.now() > expiresAt) return false;
        await recs.put({ ...next, on: cur.on, pieces: cur.pieces, at: new Date().toISOString() } as never);
        window.dispatchEvent(new Event(CHANGED));
        return true;
      } });
    }
  } catch { useToast.getState().show(i18n.t('log.error')); }
}

const busy = new Set<string>();
/**
 * The one tap. Not ticked: log the usual amount as a food entry in the staple's meal (Added · Undo). Ticked: remove that day's entries of the food (Removed · Undo).
 * `entries` are that day's food entries (the same records the Diary shows).
 */
export async function toggleStaple(def: StapleDef, pieces: number, date: DateKey, entries: readonly FoodLogEntry[]): Promise<void> {
  if (busy.has(def.key)) return;
  busy.add(def.key);
  try {
    const mine = entriesOfStaple(entries, def);
    if (mine.length === 0) {
      const food = await getFood(def.foodId);
      if (!food) { useToast.getState().show(i18n.t('log.error')); return; }
      const name = foodName(food, lang());
      await logFood(entryFromFood(food, Math.round(pieces * def.pieceGrams * 10) / 10, def.meal, date, timeKeyOf(), name, undefined, 'manual', pieces),
        i18n.t('staples.added', { name: lang() === 'hr' ? def.hr : def.en }));
      return;
    }
    const svc = logService('foodLog');
    const results: Awaited<ReturnType<typeof svc.remove>>[] = [];
    for (const e of mine) results.push(await svc.remove(e.id));
    const undo: UndoHandle = { expiresAt: Math.min(...results.map((r) => r.undo.expiresAt)), undo: async () => (await Promise.all(results.map((r) => r.undo.undo()))).every(Boolean) };
    useToast.getState().show(i18n.t('staples.removed', { name: lang() === 'hr' ? def.hr : def.en }), undo);
  } catch { useToast.getState().show(i18n.t('log.error')); } finally { busy.delete(def.key); }
}

export { DAILY_STAPLES, entriesOfStaple, piecesLogged };
