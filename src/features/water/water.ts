import i18n from '../../i18n';
import { format } from 'date-fns';
import { logCreate, logRemove, logService, useToast, type UndoHandle } from '../../lib/log';
import type { WaterEntry } from '../../lib/db/entities.ts';
import { latestWater, sortWater } from './latest.ts';
export { latestWater, sortWater };
import type { FieldDef } from '../../components/log/LogEditor';
import { mlToReach } from './glasses';

export const DEFAULT_WATER_ML = 250;

export const dayKey = (d = new Date()) => format(d, 'yyyy-MM-dd');
export const timeKey = (d = new Date()) => format(d, 'HH:mm');

/** One tap, no dialog: adds the default glass and shows the Undo toast. */
export function addWater(ml = DEFAULT_WATER_ML, date = dayKey()) {
  return logCreate('waterLog', { date, time: timeKey(), ml }, i18n.t('water.added', { ml }));
}

/** Essentials first (amount); day and time live behind "More". */
export function waterFields(t: (k: string) => string): FieldDef[] {
  return [
    { key: 'ml', label: t('water.amount'), type: 'number', min: 10, max: 5000, step: 10 },
    { key: 'time', label: t('water.time'), type: 'time', more: true },
    { key: 'date', label: t('water.date'), type: 'date', more: true },
  ];
}

/** The "-" button: removes the latest glass with a "Removed 250 ml · Undo" toast. Resolves false when there is none. */
export async function removeLatestWater(items: WaterEntry[]): Promise<boolean> {
  const last = latestWater(items);
  if (!last) return false;
  await logRemove('waterLog', last.id, i18n.t('water.removedMl', { ml: last.ml }));
  return true;
}

/** Remove one specific glass (swipe, hover icon) with the same toast. */
export const removeWater = (e: WaterEntry) => logRemove('waterLog', e.id, i18n.t('water.removedMl', { ml: e.ml }));

/**
 * Set the day to exactly `glasses` glasses in one change: adds one glass record for the difference, or takes the
 * difference off the latest glasses (newest first; the last one may be trimmed). One toast, one Undo that restores
 * the previous count. No-op when the day already holds that amount.
 */
export async function setWaterGlasses(items: WaterEntry[], glasses: number, date = dayKey()): Promise<void> {
  const delta = mlToReach(items.reduce((s, e) => s + e.ml, 0), glasses);
  if (delta === 0) return;
  const svc = logService('waterLog');
  const undos: UndoHandle[] = [];
  try {
    if (delta > 0) {
      const r = await svc.create({ date, time: timeKey(), ml: delta });
      undos.push(r.undo);
    } else {
      let left = -delta;
      for (const e of [...sortWater(items)].reverse()) {
        if (left <= 0) break;
        if (e.ml <= left) { undos.push((await svc.remove(e.id)).undo); left -= e.ml; }
        else { undos.push((await svc.update(e.id, { ml: e.ml - left })).undo); left = 0; }
      }
    }
  } catch {
    useToast.getState().show(i18n.t('log.error'));
    return;
  }
  const undo: UndoHandle = {
    expiresAt: Math.min(...undos.map((u) => u.expiresAt)),
    undo: async () => {
      let ok = true;
      for (const u of [...undos].reverse()) ok = (await u.undo()) && ok;
      return ok;
    },
  };
  useToast.getState().show(delta > 0 ? i18n.t('water.added', { ml: delta }) : i18n.t('water.removedMl', { ml: -delta }), undo);
}
