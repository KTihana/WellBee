import i18n from '../../i18n';
import type { DateKey, SkinNight, SkinProduct } from '../../lib/db/entities.ts';
import { nightOfType } from '../../lib/skin/catalog.ts';
import { daysWith, daysWithout, normalizeDays } from '../../lib/skin/dayEdit.ts';
import { activeDays } from '../../lib/skin/ready.ts';
import { effective, insertByRank, type When } from '../../lib/skin/suggest.ts';
import { weekdayOf } from '../../lib/careDays.ts';
import { removedToast } from '../routine/undo.ts';
import { logService } from '../../lib/log';
import { emitLogChange } from '../../lib/log';
import { routineId, saveRoutine } from './actions.ts';
import type { Skin } from './hooks.ts';
import './dayStrings.ts';

/** "Every <weekday>": changes go to the weekly plan (the routine's own days per step), never to one date. One Undo puts both routines back. */
const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const repo = () => logService('skinLog').repo;

async function weekly(msg: string, run: () => Promise<void>): Promise<void> {
  const prev = await Promise.all((['am', 'pm'] as const).map((w) => repo().get(routineId(w))));
  await run();
  emitLogChange('skinLog');
  removedToast(msg, () => void (async () => {
    for (let i = 0; i < 2; i++) { const w = (['am', 'pm'] as const)[i]; if (prev[i]) await repo().put(prev[i]!); else if (await repo().get(routineId(w))) await repo().remove(routineId(w)); }
    emitLogChange('skinLog');
  })());
}
const listOf = (skin: Skin, w: When) => effective(skin.routineProducts, w, skin.saved[w], skin.ranOut);
/** The days a step happens on now: her own days, else (an active) the plan's, else every day (undefined). */
function currentDays(skin: Skin, w: When, p: SkinProduct): number[] | undefined {
  const own = skin.saved[w]?.days?.[p.id];
  if (own?.length) return own;
  return nightOfType(p.type) && !(skin.level === 'experienced' && p.type === 'azelaic') ? activeDays(skin.nights(skin.today, 7), p.type) : undefined;
}
const save = (skin: Skin, w: When, list: SkinProduct[], days: Record<string, number[]>) => saveRoutine(w, list, skin.saved[w], skin.products, days);
const daysMap = (skin: Skin, w: When) => ({ ...(skin.saved[w]?.days ?? {}) });

/** Take a step off every <weekday> (it stays on its other days; with no day left it leaves the routine). */
export function weekSkip(skin: Skin, w: When, p: SkinProduct, date: DateKey): Promise<void> {
  const wd = weekdayOf(date);
  return weekly(t('skin.day.weekSaved'), async () => {
    const left = daysWithout(currentDays(skin, w, p), wd);
    const list = listOf(skin, w);
    const d = daysMap(skin, w);
    if (!left.length) { delete d[p.id]; await save(skin, w, list.filter((x) => x.id !== p.id), d); return; }
    const nd = normalizeDays(left); if (nd) d[p.id] = nd; else delete d[p.id];
    await save(skin, w, list, d);
  });
}
/** Put a shelf product on every <weekday>. */
export function weekAdd(skin: Skin, w: When, p: SkinProduct, date: DateKey): Promise<void> {
  const wd = weekdayOf(date);
  return weekly(t('skin.day.weekSaved'), async () => {
    const list = listOf(skin, w), d = daysMap(skin, w);
    if (list.some((x) => x.id === p.id)) { const cur = currentDays(skin, w, p); if (cur) { const nd = normalizeDays(daysWith(cur, wd)); if (nd) d[p.id] = nd; else delete d[p.id]; } await save(skin, w, list, d); return; }
    d[p.id] = [wd];
    await save(skin, w, insertByRank(list, p), d);
  });
}
/** Make every <weekday> evening this night: the old night's active loses that weekday, the new one gains it. */
export function weekNight(skin: Skin, night: SkinNight, date: DateKey): Promise<void> {
  const wd = weekdayOf(date);
  return weekly(t('skin.day.weekSaved'), async () => {
    const list = listOf(skin, 'pm'), d = daysMap(skin, 'pm');
    for (const p of list) {
      const k = nightOfType(p.type); if (!k) continue;
      const cur = currentDays(skin, 'pm', p);
      const next = k === night ? daysWith(cur, wd) : daysWithout(cur, wd);
      const nd = next.length ? normalizeDays(next) : [];
      if (nd === undefined) delete d[p.id]; else d[p.id] = nd.length ? nd : [0]; // [0]: never (no weekday left), the active keeps its place on the shelf and in the list
    }
    await save(skin, 'pm', list, d);
  });
}
