import type { CalendarCompletion, CalendarItem, CalendarItemType, CompletionStatus, DateKey } from './db/entities.ts';
import { addDays, expandOccurrences, parseDate } from './recurrence.ts';

/** One dated instance of a calendar item. `status` is 'pending' unless a completion row says otherwise. */
export interface Occurrence {
  /** `${itemId}@${date}`, stable and unique */
  key: string;
  itemId: string;
  /** the item as shown on this day (with "Only this day" changes applied) */
  item: CalendarItem;
  /** the item itself, without per-day changes */
  series: CalendarItem;
  date: DateKey;
  /** 'HH:mm' or undefined (all-day) */
  time?: string;
  status: CompletionStatus;
  /** set when this occurrence was moved here from another day */
  movedFrom?: DateKey;
  /** the series day this occurrence belongs to (where its completion row lives); equals `date` unless moved */
  originDate: DateKey;
  /** true when "Only this day" changes (title / time / ...) apply to it */
  overridden?: boolean;
}

export const occurrenceKey = (itemId: string, date: DateKey) => `${itemId}@${date}`;

/** Chronological order: all-day first, then by time, then title. */
export function compareOccurrences(a: Occurrence, b: Occurrence): number {
  return a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.item.title.localeCompare(b.item.title);
}

/** Apply a row's "Only this day" override to the item (title, time, duration, note). */
function withOverride(item: CalendarItem, o?: CalendarCompletion['override']): CalendarItem {
  if (!o) return item;
  return { ...item, ...(o.title !== undefined && { title: o.title }), ...(o.time !== undefined && { time: o.time }), ...(o.durationMin !== undefined && { durationMin: o.durationMin }), ...(o.note !== undefined && { note: o.note }) };
}

/**
 * Pure expander: items + completion rows + a date range (inclusive) -> sorted occurrences.
 * Skips archived and soft-deleted items/completions. A 'moved' completion hides the original day and shows
 * the occurrence on `movedTo` (state in `movedStatus`, optional `override`); `movedTo === date` is a same-day change.
 * A moved occurrence never duplicates one the series already has that day. Legacy one-off `item.status` is used when no row exists.
 */
export function occurrencesInRange(items: CalendarItem[], completions: CalendarCompletion[], from: DateKey, to: DateKey): Occurrence[] {
  const byKey = new Map<string, CalendarCompletion>();
  for (const c of completions) if (!c.deletedAt) byKey.set(occurrenceKey(c.itemId, c.date), c);
  const out: Occurrence[] = [];
  // moved occurrences may originate outside the range, so widen the source window by a year each way for the lookup only
  const wideFrom = addDays(from, -366);
  const wideTo = addDays(to, 366);
  for (const item of items) {
    if (item.deletedAt || item.archived) continue;
    const make = (shown: DateKey, origin: DateKey, status: CompletionStatus, c?: CompletionStatus | CalendarCompletion): Occurrence => {
      const row = typeof c === 'object' ? c : undefined;
      const it = withOverride(item, row?.override);
      return { key: occurrenceKey(item.id, shown), itemId: item.id, item: it, series: item, date: shown, originDate: origin, time: it.time, status, movedFrom: shown === origin ? undefined : origin, overridden: row?.override ? true : undefined };
    };
    const natural = expandOccurrences(item.recurrence, wideFrom, wideTo);
    const stays = new Set<DateKey>(); // days the series itself shows (not moved away)
    for (const date of natural) { const c = byKey.get(occurrenceKey(item.id, date)); if (!(c?.status === 'moved' && c.movedTo && c.movedTo !== date)) stays.add(date); }
    const taken = new Set<DateKey>();
    for (const date of natural) {
      const c = byKey.get(occurrenceKey(item.id, date));
      if (c?.status === 'moved' && c.movedTo) {
        const target = c.movedTo;
        if (target < from || target > to) continue;
        if (target !== date && (stays.has(target) || taken.has(target))) continue; // would duplicate: the series already has that day
        taken.add(target);
        out.push(make(target, date, c.movedStatus ?? 'pending', c));
        continue;
      }
      if (date < from || date > to) continue;
      const status = c?.status ?? (item.recurrence.kind === 'once' ? item.status ?? 'pending' : 'pending');
      taken.add(date);
      out.push(make(date, date, status));
    }
  }
  return out.sort(compareOccurrences);
}

/** The completion row that governs the occurrence shown on `date` (a row moved here, else the row of that day unless it moved away). */
export function rowForOccurrence(rows: CalendarCompletion[], itemId: string, date: DateKey): CalendarCompletion | undefined {
  const mine = rows.filter((c) => c.itemId === itemId && !c.deletedAt);
  return mine.find((c) => c.status === 'moved' && c.movedTo === date) ?? mine.find((c) => c.date === date && !(c.status === 'moved' && c.movedTo !== date));
}

type Override = NonNullable<CalendarCompletion['override']>;
/** Only the fields of `next` that differ from the item's own values (what "Only this day" has to store). */
export function overrideDiff(item: CalendarItem, next: Override): Override {
  const out: Override = {};
  for (const k of ['title', 'time', 'durationMin', 'note'] as const) if (k in next && next[k] !== item[k]) (out as Record<string, unknown>)[k] = next[k];
  return out;
}

/**
 * The completion row for a per-day change: move to `movedTo` (same day = time/title change only) with `override`.
 * Returns `null` when nothing differs (no row needed: the occurrence is back to normal) and keeps done/skipped state.
 */
export function rescheduleRow(origin: DateKey, prev: CalendarCompletion | undefined, movedTo: DateKey, override: Override): Pick<CalendarCompletion, 'date' | 'status' | 'movedTo' | 'movedStatus' | 'override'> | { status: 'done' | 'skipped'; date: DateKey; movedTo?: undefined; movedStatus?: undefined; override?: undefined } | null {
  const state = prev?.status === 'moved' ? prev.movedStatus : prev?.status === 'done' || prev?.status === 'skipped' ? prev.status : undefined;
  const hasOverride = Object.keys(override).length > 0;
  if (movedTo === origin && !hasOverride) return state ? { date: origin, status: state } : null;
  return { date: origin, status: 'moved', movedTo, movedStatus: state, override: hasOverride ? override : undefined };
}

/** Group occurrences by day. */
export function groupByDate(occ: Occurrence[]): Map<DateKey, Occurrence[]> {
  const m = new Map<DateKey, Occurrence[]>();
  for (const o of occ) { const l = m.get(o.date); if (l) l.push(o); else m.set(o.date, [o]); }
  return m;
}

/** Monday of the week containing `d`. */
export function weekStart(d: DateKey): DateKey {
  const wd = ((((parseDate(d) + 3) % 7) + 7) % 7); // 0 = Mon
  return addDays(d, -wd);
}
export function monthStart(d: DateKey): DateKey { return `${d.slice(0, 7)}-01`; }
export function monthEnd(d: DateKey): DateKey {
  const [y, m] = d.split('-').map(Number);
  return addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, -1);
}

const GUESS: [CalendarItemType, RegExp][] = [
  ['checkup', /check-?up|doctor|dentist|dental|lab\b|blood test|smear|screening|appointment|ginekolog|zubar|lijecnik|liječnik|pregled|nalaz|krv/i],
  ['supplement', /vitamin|supplement|magnesium|iron\b|omega|\bd3\b|zinc|folate|b12|dodatak|željezo|zeljezo|magnezij/i],
  ['skincare', /skin|serum|retinol|cleans|moistur|\bspf\b|mask|toner|peel|face|lice|krema|maska|čišć|cisc/i],
  ['workout', /workout|run\b|running|gym|yoga|pilates|walk|swim|cycling|strength|stretch|trening|vježb|vjezb|hod|trčanj|trcanj|plivanj/i],
];
/** Smart default for the kind, from the title. Falls back to 'custom'. */
export function guessType(title: string): CalendarItemType {
  const t = title.trim();
  if (!t) return 'custom';
  return GUESS.find(([, re]) => re.test(t))?.[0] ?? 'custom';
}
