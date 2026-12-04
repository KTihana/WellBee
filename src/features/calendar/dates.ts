import { addDays, addMonths, format, parseISO } from 'date-fns';
import { enGB } from 'date-fns/locale/en-GB';
import { hr } from 'date-fns/locale/hr';
import type { DateKey } from '../../lib/db/entities.ts';

const HR_MONTH_GEN = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'prosinca'];
const HR_MONTH_NOM = ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'];
const HR_WEEKDAY = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
export const WEEKDAY_LETTERS = { en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], hr: ['P', 'U', 'S', 'Č', 'P', 'S', 'N'] };

export const key = (d: Date): DateKey => format(d, 'yyyy-MM-dd');
export const shift = (d: DateKey, days: number): DateKey => key(addDays(parseISO(d), days));
export const shiftMonths = (d: DateKey, n: number): DateKey => key(addMonths(parseISO(d), n));

const isHr = (lang: string) => lang === 'hr';
const ordinalDay = (d: Date, lang: string) => (isHr(lang) ? `${d.getDate()}.` : String(d.getDate()));

/** "Monday 9 November" / "ponedjeljak 9. studenoga". */
export function longDay(day: DateKey, lang: string): string {
  const d = parseISO(day);
  if (!isHr(lang)) return format(d, 'EEEE d MMMM', { locale: enGB });
  const w = HR_WEEKDAY[d.getDay()];
  return `${w[0].toUpperCase()}${w.slice(1)} ${ordinalDay(d, lang)} ${HR_MONTH_GEN[d.getMonth()]}`;
}
/** "Mon 9 Nov" / "pon 9. stu". */
export function shortDay(day: DateKey, lang: string): string {
  const d = parseISO(day);
  return isHr(lang) ? format(d, 'EEE d. MMM', { locale: hr }) : format(d, 'EEE d MMM', { locale: enGB });
}
/** "November 2026" / "studeni 2026". */
export function monthTitle(day: DateKey, lang: string): string {
  const d = parseISO(day);
  return isHr(lang) ? `${HR_MONTH_NOM[d.getMonth()]} ${d.getFullYear()}` : format(d, 'MMMM yyyy', { locale: enGB });
}
/** "9-15 Nov". */
export function weekRange(start: DateKey, lang: string): string {
  const a = parseISO(start); const b = parseISO(shift(start, 6));
  const month = (d: Date) => (isHr(lang) ? format(d, 'MMM', { locale: hr }) : format(d, 'MMM', { locale: enGB }));
  const dot = isHr(lang) ? '.' : '';
  return a.getMonth() === b.getMonth() ? `${a.getDate()}${dot}–${b.getDate()}${dot} ${month(b)}` : `${a.getDate()}${dot} ${month(a)} – ${b.getDate()}${dot} ${month(b)}`;
}
export const dayNum = (day: DateKey) => Number(day.slice(8));
