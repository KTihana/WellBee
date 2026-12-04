import type { DateKey, Photo } from './db/entities.ts';
import { addMonthsKey } from './checkups.ts';

/** Progress photos are taken in three places; each has its own monthly calendar item. */
export type PhotoArea = 'skin' | 'hair' | 'body';
export const PHOTO_AREAS: PhotoArea[] = ['skin', 'hair', 'body'];

/** Reminder gap: a month after the latest photo (the item itself repeats on the monthly rule). */
export const PHOTO_TIME = '09:00';

/** Stable calendar item id per area: every device derives the same one, so the item is made once and syncs. */
export const photoItemId = (a: PhotoArea): string => `photos-${a}`;
export const photoAreaOfItem = (id: string): PhotoArea | null => PHOTO_AREAS.find((a) => photoItemId(a) === id) ?? null;
/** The screen where that area's photos live. */
export const PHOTO_ROUTE: Record<PhotoArea, string> = { skin: '/skincare/progress', hair: '/haircare/progress', body: '/fitness/body' };

/** Which area a photo belongs to (hair length photos made before they had their own kind carry the tag `area:hair-length`). */
export function photoAreaOf(p: Pick<Photo, 'kind' | 'tags'>): PhotoArea | null {
  if (p.kind === 'hair' || p.tags.includes('area:hair-length')) return 'hair';
  if (p.kind === 'skin') return 'skin';
  if (p.kind === 'progress' && !p.tags.some((x) => x.startsWith('area:'))) return 'body';
  return null;
}

/** First reminder day: four weeks after the latest photo, but never in the past; no photo yet = today. */
export function firstPhotoDay(photoDates: DateKey[], today: DateKey): DateKey {
  const latest = photoDates.reduce<DateKey | undefined>((m, d) => (!m || d > m ? d : m), undefined);
  if (!latest) return today;
  const next = addMonthsKey(latest, 1);
  return next > today ? next : today;
}
