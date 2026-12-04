/**
 * "When did I start?" as she remembers it: an exact day, a month, a year, "about N years ago" or "for years". Pure and language-free except
 * for `formatStartWhen`, which takes the language. A record keeps its old exact-date field working: `startPatch` writes the approximate day
 * there (so every range filter and sort keeps working) and the original expression in `startWhen`, which is what the screens and the report show.
 */
import type { DateKey } from './db/entities.ts';

export type StartWhen =
  | { kind: 'date'; date: DateKey }
  | { kind: 'month'; y: number; m: number }
  | { kind: 'year'; y: number }
  | { kind: 'ago'; years: number }
  | { kind: 'long' };

/** "For years" counts as ten years back when it has to be placed on a timeline. */
export const LONG_YEARS = 10;
const pad = (n: number) => String(n).padStart(2, '0');
const yearsBack = (today: DateKey, years: number): DateKey => {
  const y = Number(today.slice(0, 4)) - years, m = Number(today.slice(5, 7)), d = Number(today.slice(8, 10));
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); // 29 Feb in a year without one becomes 28 Feb
  return `${y}-${pad(m)}-${pad(Math.min(d, last))}`;
};

/** An approximate day for sorting and charts: the day itself; the 15th of a month; 1 July of a year; today minus N years; today minus ten years. */
export function sortKey(s: StartWhen, today: DateKey = new Date().toISOString().slice(0, 10)): DateKey {
  switch (s.kind) {
    case 'date': return s.date;
    case 'month': return `${s.y}-${pad(s.m)}-15`;
    case 'year': return `${s.y}-07-01`;
    case 'ago': return yearsBack(today, s.years);
    case 'long': return yearsBack(today, LONG_YEARS);
  }
}

/** Never later than today (a future guess is clamped). */
export const sortKeyClamped = (s: StartWhen, today: DateKey): DateKey => { const k = sortKey(s, today); return k > today ? today : k; };

export const isExact = (s: StartWhen | undefined): s is { kind: 'date'; date: DateKey } => s?.kind === 'date';

/** What a record means by its start: the new field, else the old exact day. */
export function startWhenOf(exact: DateKey | undefined, sw: StartWhen | undefined): StartWhen | undefined {
  if (sw && validStartWhen(sw)) return sw;
  return exact && /^\d{4}-\d{2}-\d{2}$/.test(exact) ? { kind: 'date', date: exact } : undefined;
}
export function validStartWhen(s: unknown): s is StartWhen {
  if (!s || typeof s !== 'object') return false;
  const o = s as Record<string, unknown>;
  switch (o.kind) {
    case 'date': return typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date);
    case 'month': return Number.isInteger(o.y) && Number.isInteger(o.m) && (o.m as number) >= 1 && (o.m as number) <= 12 && (o.y as number) > 1900;
    case 'year': return Number.isInteger(o.y) && (o.y as number) > 1900;
    case 'ago': return Number.isInteger(o.years) && (o.years as number) >= 1 && (o.years as number) <= 80;
    case 'long': return true;
    default: return false;
  }
}

/**
 * The fields to store with a record: `startWhen` only when it is NOT an exact day (an exact day is just the old field), and the approximate day for
 * the old field (`key`, e.g. 'startedOn'). Pass undefined to clear both.
 */
export function startPatch(s: StartWhen | undefined, today?: DateKey): { exact: DateKey | undefined; startWhen: StartWhen | undefined } {
  if (!s) return { exact: undefined, startWhen: undefined };
  const t = today ?? new Date().toISOString().slice(0, 10);
  return { exact: sortKeyClamped(s, t), startWhen: s.kind === 'date' ? undefined : s };
}

/** For records whose exact-day field means something else (an opened day that drives an expiry): only an exact day goes there, anything rougher goes to `startWhen`. */
export const splitStart = (s: StartWhen | undefined): { date: DateKey | undefined; startWhen: StartWhen | undefined } =>
  (s?.kind === 'date' ? { date: s.date, startWhen: undefined } : { date: undefined, startWhen: s });

export const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hr: ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'],
} as const;
/** Croatian counted years: 1 godinu, 2-4 godine, 5+ godina (11-14 godina). */
const hrYears = (n: number) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? `${n} godinu` : a >= 2 && a <= 4 && !(b >= 12 && b <= 14) ? `${n} godine` : `${n} godina`; };

export function formatStartWhen(s: StartWhen, lang: string): string {
  const hr = lang === 'hr';
  switch (s.kind) {
    case 'date': { const [y, m, d] = s.date.split('-').map(Number); return hr ? `${d}. ${m}. ${y}.` : `${d} ${MONTHS.en[m - 1]} ${y}`; }
    case 'month': return hr ? `${MONTHS.hr[s.m - 1]} ${s.y}.` : `${MONTHS.en[s.m - 1]} ${s.y}`;
    case 'year': return hr ? `${s.y}.` : String(s.y);
    case 'ago': return hr ? `prije oko ${hrYears(s.years)}` : `about ${s.years} ${s.years === 1 ? 'year' : 'years'} ago`;
    case 'long': return hr ? 'godinama' : 'for years';
  }
}

/** Convenience for screens: the text of a record's start, or '' when it has none. */
export function startText(exact: DateKey | undefined, sw: StartWhen | undefined, lang: string): string {
  const s = startWhenOf(exact, sw);
  return s ? formatStartWhen(s, lang) : '';
}

/** Whole years she has been at it, for "for years" style summaries. */
export const yearsSince = (s: StartWhen, today: DateKey): number => Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${sortKey(s, today)}T12:00:00Z`)) / (365.25 * 864e5));
