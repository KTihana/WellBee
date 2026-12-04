import { useCallback, useEffect, useMemo, useState } from 'react';
import i18n from '../../i18n';
import type { CalendarItem, DateKey } from '../../lib/db/entities.ts';
import { logService, logUpdate, onLogChange } from '../../lib/log';
import { PHOTO_TIME, firstPhotoDay, photoItemId, type PhotoArea } from '../../lib/progressPhotos.ts';
import { expandOccurrences, addDays } from '../../lib/recurrence.ts';
import { dayKey } from '../water/water.ts';
import './photoStrings.ts';

const titleOf = (a: PhotoArea) => i18n.t('photoRem.title', { area: i18n.t(`photoRem.${a}`) });
const ruleFrom = (startDate: DateKey) => ({ kind: 'monthly' as const, startDate });

/**
 * Make the area's monthly item the first time a photo exists (smart default, no setup). `seed` writes it only if this id was never
 * seen here or on another device, so a deleted item or an "off" (archived) one is never brought back and two devices make one.
 */
export async function ensurePhotoItem(area: PhotoArea, photoDates: DateKey[], today: DateKey = dayKey()): Promise<void> {
  if (!photoDates.length) return;
  await logService('calendarItems').seed({
    id: photoItemId(area), title: titleOf(area), type: 'custom', time: PHOTO_TIME, remindMin: 0,
    recurrence: ruleFrom(firstPhotoDay(photoDates, today)),
  } as never);
}

/** Toggle: on = (re)start the monthly item from the next due day (Undo toast); off = hide it (archived), never delete, so "off" sticks and syncs. */
export async function setPhotoReminder(area: PhotoArea, on: boolean, photoDates: DateKey[], today: DateKey = dayKey()): Promise<void> {
  const svc = logService('calendarItems');
  const cur = await svc.get(photoItemId(area));
  const msg = i18n.t(on ? 'photoRem.added' : 'photoRem.off');
  if (!cur) {
    await svc.seed({ id: photoItemId(area), title: titleOf(area), type: 'custom', time: PHOTO_TIME, remindMin: 0, recurrence: ruleFrom(firstPhotoDay(photoDates, today)) } as never);
    return;
  }
  if (cur.deletedAt) { // removed by hand from the calendar: turning it on again brings the same item back
    await svc.repo.put({ ...cur, deletedAt: undefined, archived: false, title: titleOf(area), recurrence: ruleFrom(firstPhotoDay(photoDates, today)) });
    return;
  }
  if (on) await logUpdate('calendarItems', cur.id, { archived: false, title: titleOf(area), recurrence: ruleFrom(firstPhotoDay(photoDates, today)) }, msg);
  else await logUpdate('calendarItems', cur.id, { archived: true }, msg);
}

export interface PhotoReminderState {
  /** the live (not off) monthly item, if any */
  item?: CalendarItem;
  /** next due day from today on */
  next?: DateKey;
  /** today is a photo day and no photo was taken yet today */
  due: boolean;
  loading: boolean;
}

/** State of an area's reminder; also makes it by default once a photo exists, keeps its title in the app language, and ticks a photo day when its photo is taken. */
export function usePhotoReminder(area: PhotoArea, photoDates: DateKey[]): PhotoReminderState {
  const [item, setItem] = useState<CalendarItem | undefined>();
  const [loading, setLoading] = useState(true);
  const today = dayKey();
  const key = photoDates.join(',');
  const reload = useCallback(async () => {
    try { const it = await logService('calendarItems').get(photoItemId(area)); setItem(it && !it.deletedAt ? it : undefined); } catch { setItem(undefined); }
    setLoading(false);
  }, [area]);
  useEffect(() => { void reload(); return onLogChange((s) => { if (s === 'calendarItems') void reload(); }); }, [reload]);
  const dates = useMemo(() => key.split(',').filter(Boolean), [key]);
  useEffect(() => { if (!loading) void ensurePhotoItem(area, dates).catch(() => undefined); }, [area, dates, loading]);
  // items made earlier as "every 28 days" become really monthly (same start day)
  useEffect(() => { if (item && item.recurrence.kind === 'everyNDays' && item.recurrence.interval === 28) void logService('calendarItems').update(item.id, { recurrence: ruleFrom(item.recurrence.startDate) }).catch(() => undefined); }, [item]);
  const live = item && !item.archived ? item : undefined;
  const title = titleOf(area);
  useEffect(() => { if (live && live.title !== title) void logService('calendarItems').update(live.id, { title }).catch(() => undefined); }, [live, title]);
  const dueToday = !!live && expandOccurrences(live.recurrence, today, today).length > 0;
  const tookToday = dates.includes(today);
  useEffect(() => {
    if (!live || !dueToday || !tookToday) return;
    const svc = logService('calendarCompletions');
    void svc.list(today).then((rows) => { if (!rows.some((r) => r.itemId === live.id && r.date === today)) return svc.create({ itemId: live.id, date: today, status: 'done', completedAt: new Date().toISOString() }); }).catch(() => undefined);
  }, [live, dueToday, tookToday, today]);
  const next = live ? expandOccurrences(live.recurrence, today, addDays(today, 62))[0] : undefined;
  return { item: live, next, due: dueToday && !tookToday, loading };
}
