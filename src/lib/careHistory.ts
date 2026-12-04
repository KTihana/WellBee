import type { DateKey } from './db/entities.ts';
import { addDays } from './recurrence.ts';
import type { FaceKey } from './skin/tracker.ts';

/** Skin care and Hair care history: what each past day looked like, and this month against last month. Pure. */
export type DayStatus = 'done' | 'partial' | 'none';
export interface HistDay { status: DayStatus; face?: FaceKey; /** a session or a massage happened */ extra?: boolean }

const SCORE: Record<FaceKey, number> = { great: 5, good: 4, okay: 3, low: 2, rough: 1 };
const FACE_OF = ['rough', 'low', 'okay', 'good', 'great'] as const;
/** The average of check-in faces as the nearest face. */
export const avgFace = (faces: readonly FaceKey[]): FaceKey | undefined => (faces.length ? FACE_OF[Math.round(faces.reduce((n, f) => n + SCORE[f], 0) / faces.length) - 1] : undefined);

export interface Period { routineDays: number; checkins: number; face?: FaceKey; extras: number }
/** Totals of one month (`first` = its first day, `last` = its last day or today). */
export function periodOf(data: Readonly<Record<DateKey, HistDay>>, first: DateKey, last: DateKey): Period {
  const faces: FaceKey[] = [];
  let routineDays = 0, extras = 0;
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const h = data[d];
    if (!h) continue;
    if (h.status === 'done') routineDays++;
    if (h.face) faces.push(h.face);
    if (h.extra) extras++;
  }
  return { routineDays, checkins: faces.length, face: avgFace(faces), extras };
}
export const hasData = (p: Period): boolean => p.routineDays > 0 || p.checkins > 0 || p.extras > 0;

/** This month against last: only when BOTH have data (no zero-filled stats). */
export function compareMonths(cur: Period, prev: Period): { cur: Period; prev: Period } | null {
  return hasData(cur) && hasData(prev) ? { cur, prev } : null;
}

/** First and last day of the month `back` months before the month of `today` (last is capped at today for the current month). */
export function monthRange(today: DateKey, back: number): { first: DateKey; last: DateKey; month: string } {
  const [y, m] = today.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 - back, 1));
  const first = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  const lastOfMonth = `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, '0')}-${String(end.getUTCDate()).padStart(2, '0')}`;
  return { first, last: lastOfMonth > today ? today : lastOfMonth, month: first.slice(0, 7) };
}
