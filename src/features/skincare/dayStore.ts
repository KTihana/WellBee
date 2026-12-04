import i18n from '../../i18n';
import type { DateKey, SkinLogEntry, SkinNight } from '../../lib/db/entities.ts';
import { emitLogChange, logService, useToast } from '../../lib/log';
import type { When } from '../../lib/skin/routine.ts';
import { removedToast } from '../routine/undo.ts';
import './dayStrings.ts';

/**
 * Edits of ONE day of the skin routine, stored as that date's own records (`day:<date>` for added products and her order, `skip:<date>` for skipped steps,
 * `swap:<date>` for a swapped evening night). The base routine (`routine:am` / `routine:pm`) is never touched. Each edit shows a toast with Undo; the Undo
 * puts that day's three records back as they were.
 */
const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const repo = () => logService('skinLog').repo;
export const dayId = (d: DateKey) => `day:${d}`;
const skipId = (d: DateKey) => `skip:${d}`;
const swapId = (d: DateKey) => `swap:${d}`;
const dayRows = (d: DateKey) => [dayId(d), skipId(d), swapId(d)];

async function editDay(date: DateKey, message: string, run: () => Promise<void>): Promise<void> {
  try {
    const prev = await Promise.all(dayRows(date).map((id) => repo().get(id)));
    await run();
    emitLogChange('skinLog');
    removedToast(message, () => void (async () => {
      for (let i = 0; i < prev.length; i++) { const id = dayRows(date)[i]; if (prev[i]) await repo().put(prev[i]!); else if (await repo().get(id)) await repo().remove(id); }
      emitLogChange('skinLog');
    })());
  } catch { useToast.getState().show(t('log.error')); }
}
const putDayRec = async (date: DateKey, patch: Partial<SkinLogEntry>) => { const cur = await repo().get(dayId(date)); await repo().put({ ...cur, id: dayId(date), kind: 'day', date, ...patch } as never); };

/** Add a shelf product to just that day (or take it off again). */
export function setDayAdd(date: DateKey, w: When, productId: string, on: boolean): Promise<void> {
  return editDay(date, t('skin.day.saved'), async () => {
    const cur = (await repo().get(dayId(date)))?.dayAdd ?? {};
    const list = (cur[w] ?? []).filter((x) => x !== productId);
    await putDayRec(date, { dayAdd: { ...cur, [w]: on ? [...list, productId] : list } });
  });
}

/** Quietly ensure a product is added/removed from a single day's override without a separate toast. */
export async function syncDayAdd(date: DateKey, w: When, productId: string, on: boolean): Promise<void> {
  const cur = (await repo().get(dayId(date)))?.dayAdd ?? {};
  const prev = cur[w] ?? [];
  if (prev.includes(productId) === on) return;
  const list = prev.filter((x) => x !== productId);
  await putDayRec(date, { dayAdd: { ...cur, [w]: on ? [...list, productId] : list } });
  emitLogChange('skinLog');
}
/** Her order for that day (the visible step ids). */
export function setDayOrder(date: DateKey, w: When, ids: string[]): Promise<void> {
  return editDay(date, t('skin.day.saved'), async () => { const cur = (await repo().get(dayId(date)))?.dayOrder ?? {}; await putDayRec(date, { dayOrder: { ...cur, [w]: ids } }); });
}
/** Skip a step on just that day, or take the skip back. */
export function setDaySkip(date: DateKey, productId: string): Promise<void> {
  return editDay(date, t('skin.day.saved'), async () => {
    const cur = (await repo().get(skipId(date)))?.skipped ?? [];
    const next = cur.includes(productId) ? cur.filter((x) => x !== productId) : [...cur, productId];
    if (next.length) await repo().put({ ...(await repo().get(skipId(date))), id: skipId(date), kind: 'skip', date, skipped: next } as never);
    else if (await repo().get(skipId(date))) await repo().remove(skipId(date));
  });
}
/** Swap that evening's night (the plan's own night is `auto`: choosing it again clears the swap). */
export function setDayNight(date: DateKey, night: SkinNight, auto: SkinNight): Promise<void> {
  return editDay(date, t('skin.day.saved'), async () => { if (night === auto) { if (await repo().get(swapId(date))) await repo().remove(swapId(date)); } else await repo().put({ id: swapId(date), kind: 'swap', date, night } as never); });
}
/** "Back to plan": drops every edit of that day. One Undo puts them back. */
export function resetDay(date: DateKey): Promise<void> {
  return editDay(date, t('skin.day.backDone'), async () => { for (const id of dayRows(date)) if (await repo().get(id)) await repo().remove(id); });
}
