import type { DateKey } from '../db/entities.ts';
import { addDays, isoWeekday, parseDate } from '../recurrence.ts';

/** The week (Monday first) that contains `today`. */
export function weekOf(today: DateKey): DateKey[] {
  const start = addDays(today, 1 - isoWeekday(parseDate(today)));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export interface MonthGrid { /** Monday-first cells; null = a blank before the 1st */ cells: (DateKey | null)[]; /** days of the month up to and including today */ sofar: number; days: number }

/** The month of `today` as a Monday-first grid. */
export function monthGrid(today: DateKey): MonthGrid {
  const [y, m] = today.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const first = `${today.slice(0, 7)}-01`;
  const lead = isoWeekday(parseDate(first)) - 1;
  const cells: (DateKey | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${today.slice(0, 7)}-${String(i + 1).padStart(2, '0')}`)];
  return { cells, sofar: Number(today.slice(8, 10)), days };
}

export type FaceKey = 'great' | 'good' | 'okay' | 'low' | 'rough';
const LEGACY: Record<string, FaceKey> = { clear: 'good', dry: 'okay', breakout: 'low', irritated: 'rough' };
/** A stored skin check-in as one of the shared faces; check-ins from before the faces (clear / dry / breakout / irritated) map to the nearest face. */
export const normalFeel = (f: string | undefined): FaceKey | undefined => (!f ? undefined : (LEGACY[f] ?? (['great', 'good', 'okay', 'low', 'rough'].includes(f) ? (f as FaceKey) : undefined)));

/** Up to the last `n` logged check-in days on or before `today`, oldest first (skips days with no check-in). */
export function recentFeels(feels: Readonly<Record<DateKey, string>>, today: DateKey, n = 14): (FaceKey | undefined)[] {
  return Object.entries(feels)
    .filter(([d]) => d <= today)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => normalFeel(v))
    .filter((v): v is FaceKey => v != null)
    .slice(-n);
}
