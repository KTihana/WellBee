import type { Checkup, DateKey } from './db/entities.ts';
import { parseDate } from './recurrence.ts';
import checkupsData from '../data/checkups.hr.json';

/**
 * Suggested check-ups with a smart default interval (months). The user can change the interval; nothing is required.
 * Programme and routine defaults come from the sourced data file `src/data/checkups.hr.json` (HZJZ programmes etc.), plus a dentist and an eye check.
 */
export interface CheckupKind {
  key: string; en: string; hr: string; months: number; specialty: string;
  /** ages the check applies to (programmes: the invited ages); absent = any */
  ageMin?: number; ageMax?: number;
  /** only for these diets / only when trying to conceive: no profile answer yet, so such checks are left out of the suggestions */
  diet?: string[]; trying?: boolean;
  rule?: { en: string; hr: string };
  sources?: { label: string; url: string }[];
}
const DEFAULT_KINDS: CheckupKind[] = [
  { key: 'dentist', en: 'Dentist', hr: 'Zubar', months: 6, specialty: 'dentist' },
  { key: 'eye', en: 'Eye check', hr: 'Pregled očiju', months: 24, specialty: 'ophthalmology' },
];

interface DataRow { id: string; name: { en: string; hr: string }; ageMin?: number | null; ageMax?: number | null; diet?: string[] | null; pregnancy?: string[] | null; intervalMonths?: number | null; remindEveryMonths?: number | null; rule?: { en: string; hr: string }; sources?: { label: string; url: string }[] }
/** "Breast cancer screening (not yet due)" -> "Breast cancer screening": whether it is due is decided by her age here. */
const plainName = (s: string) => s.replace(/\s*\((not yet due|još nije na redu)\)\s*$/i, '').replace(/\s*\([^)]{21,}\)\s*$/, ''); // long bracket lists are dropped from the title

/** The data file's rows as check-up kinds. Rows without an interval (e.g. preconception) are skipped; bad rows are ignored. */
export function kindsFromData(file: unknown): CheckupKind[] {
  const mod = (file as { default?: unknown })?.default ?? file;
  const rows = (mod as { checkups?: unknown })?.checkups;
  if (!Array.isArray(rows)) return [];
  return (rows as DataRow[]).flatMap((r) => {
    const months = r?.remindEveryMonths ?? r?.intervalMonths;
    if (typeof r?.id !== 'string' || typeof r.name?.en !== 'string' || !months || months <= 0) return [];
    return [{ key: r.id, en: plainName(r.name.en), hr: plainName(r.name.hr ?? r.name.en), months: Math.round(months), specialty: r.id, ageMin: r.ageMin ?? undefined, ageMax: r.ageMax ?? undefined, diet: r.diet ?? undefined, trying: r.pregnancy?.includes('trying') || undefined, rule: r.rule, sources: r.sources }];
  });
}
export const CHECKUP_KINDS: CheckupKind[] = [...kindsFromData(checkupsData), ...DEFAULT_KINDS];

/** Suggest a kind when it applies to her age (unknown age: suggest it, she can skip) and is not tied to a diet or trying to conceive. */
export function suggestable(k: CheckupKind, ageYears?: number): boolean {
  if (k.diet?.length || k.trying) return false;
  if (ageYears === undefined) return true;
  return (k.ageMin === undefined || ageYears >= k.ageMin) && (k.ageMax === undefined || ageYears <= k.ageMax);
}

/** Whole years on `today` from a birth date. */
export function ageOn(birthDate: DateKey, today: DateKey): number {
  const [by, bm, bd] = birthDate.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}
export const INTERVALS = [6, 12, 24, 36];

/** `d` plus `n` calendar months; the day is clamped to the month's end (31 Jan + 1 = 28/29 Feb). */
export function addMonthsKey(d: DateKey, n: number): DateKey {
  const [y, m, day] = d.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12), nm = (idx % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** Next due day: last done + interval; without a last date it is due now (today). */
export function nextDueFor(c: Pick<Checkup, 'lastDate' | 'everyMonths'>, today: DateKey): DateKey {
  const months = c.everyMonths ?? 12;
  return c.lastDate ? addMonthsKey(c.lastDate, months) : today;
}

export type DueState = { kind: 'now' } | { kind: 'soon'; days: number } | { kind: 'later'; days: number };
/** `now` = today or already past; `soon` = within 30 days. No guilt wording: the UI says "Due now", never "overdue". */
export function dueState(nextDue: DateKey, today: DateKey): DueState {
  const days = parseDate(nextDue) - parseDate(today);
  return days <= 0 ? { kind: 'now' } : days <= 30 ? { kind: 'soon', days } : { kind: 'later', days };
}

/** "Done today": last = today, next due moves one interval ahead. */
export function markDone(c: Pick<Checkup, 'everyMonths'>, today: DateKey): { lastDate: DateKey; nextDue: DateKey } {
  return { lastDate: today, nextDue: addMonthsKey(today, c.everyMonths ?? 12) };
}
