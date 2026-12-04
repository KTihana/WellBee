import type { TFunction } from 'i18next';
import '../features/report/adherenceStrings.ts';
import { dayText } from '../features/pdf/header.ts';
import type { DateKey } from './db/entities.ts';
import { SHORT_TRACKING_DAYS, trackedDays } from './trackedDays.ts';

export { SHORT_TRACKING_DAYS, trackedDays, trackedSince } from './trackedDays.ts';

const tail = (tracked: number, t: TFunction) => (tracked < SHORT_TRACKING_DAYS ? ` (${t('report.adh.tracked', { count: tracked })})` : '');

/**
 * How often something was done, in words, counted only over the days it was tracked ("every day since 12 Nov 2026", "12 of 14 days (since 1 Nov 2026)").
 * With fewer than 7 tracked days it adds "(tracked for N days)". Returns null when nothing was tracked (the line is left out).
 */
export function adherenceText(done: number, since: DateKey | undefined, to: DateKey, t: TFunction, lang: string, excused = 0): string | null {
  const all = trackedDays(since, to);
  // days she left a step out on purpose are neither done nor missed: they leave the denominator (and are said so)
  const tracked = all - Math.min(Math.max(0, excused), all);
  if (!since || all === 0 || tracked === 0) return null;
  const n = Math.min(done, tracked), date = dayText(since, lang);
  const left = excused > 0 ? ` (${t('report.adh.skipped', { count: Math.min(excused, all) })})` : '';
  return (n >= tracked ? t('report.adh.every', { date }) : t('report.adh.partial', { n, days: tracked, date })) + left + tail(all, t);
}
/** "twice a day on 10 of 12 days": for things that should happen twice a day (brushing), over the same tracked days. Null without data or without any such day. */
export function twiceADayText(twiceDays: number, since: DateKey | undefined, to: DateKey, t: TFunction): string | null {
  const tracked = trackedDays(since, to);
  return since && tracked > 0 && twiceDays > 0 ? t('report.adh.twice', { n: Math.min(twiceDays, tracked), days: tracked }) : null;
}
