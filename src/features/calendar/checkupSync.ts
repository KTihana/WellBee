import type { DateKey } from '../../lib/db/entities.ts';
import { addMonthsKey } from '../../lib/checkups.ts';
import { logService, useToast, type UndoHandle } from '../../lib/log';
import { dayKey } from '../water/water.ts';

/** One Undo for several changes: undoes all, true only when every part could be restored. */
export function combineUndo(parts: UndoHandle[]): UndoHandle {
  return { expiresAt: Math.min(...parts.map((p) => p.expiresAt)), undo: async () => { let ok = true; for (const p of parts) ok = (await p.undo()) && ok; return ok; } };
}

/**
 * A check-up on the Calendar ticked done (or un-ticked): the check-up itself follows ("last done" = that day, next due one interval later,
 * a reminder for the next due day), so the state is the same on the Check-ups page and the Calendar. Returns the undo of what changed.
 */
export async function syncCheckupTick(itemId: string, date: DateKey, status: 'done' | 'pending'): Promise<UndoHandle | null> {
  const item = await logService('calendarItems').get(itemId).catch(() => undefined);
  if (!item?.checkupId) return null;
  const checkups = logService('checkups'), items = logService('calendarItems');
  const c = await checkups.get(item.checkupId).catch(() => undefined);
  if (!c || c.deletedAt) return null;
  const last = date > dayKey() ? dayKey() : date;
  if (status === 'done') {
    const next = addMonthsKey(last, c.everyMonths ?? 12);
    const a = await checkups.update(c.id, { lastDate: last, nextDue: next });
    const b = await items.create({ title: item.title, type: 'checkup', checkupId: c.id, recurrence: { kind: 'once', startDate: next } });
    return combineUndo([a.undo, b.undo]);
  }
  if (c.lastDate !== last) return null; // ticked off a day that is not the latest "done": leave the check-up alone
  const prev = c.history?.[0]?.data as { lastDate?: DateKey; nextDue?: DateKey } | undefined;
  const parts: UndoHandle[] = [];
  const follow = (await items.list()).find((i) => i.checkupId === c.id && i.id !== itemId && !i.archived && i.recurrence.kind === 'once' && i.recurrence.startDate === c.nextDue);
  if (follow) parts.push((await items.remove(follow.id)).undo);
  parts.push((await checkups.update(c.id, { lastDate: prev?.lastDate, nextDue: prev?.nextDue })).undo);
  return combineUndo(parts);
}

/** Make the toast the main change just showed also undo `side`. */
export function joinToastUndo(side: UndoHandle | null): void {
  if (!side) return;
  const cur = useToast.getState().toast;
  if (cur) useToast.getState().show(cur.message, cur.undo ? combineUndo([cur.undo, side]) : side);
}
