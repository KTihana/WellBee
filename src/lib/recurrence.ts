import type { DateKey, RecurrenceRule } from './db/entities.ts';

/**
 * Recurrence expander for the calendar. Pure, no timezone surprises: all arithmetic is on
 * calendar days via UTC epoch-days, so DST never shifts an occurrence.
 * Weekdays are ISO: 1 = Monday ... 7 = Sunday.
 */

const MS_DAY = 86_400_000;

export function parseDate(d: DateKey): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Bad date: ${d}`);
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / MS_DAY);
}
export function formatDate(epochDay: number): DateKey {
  return new Date(epochDay * MS_DAY).toISOString().slice(0, 10);
}
/** ISO weekday of an epoch day (1 = Mon ... 7 = Sun). 1970-01-01 was a Thursday. */
export function isoWeekday(epochDay: number): number {
  return ((((epochDay + 3) % 7) + 7) % 7) + 1;
}
export const addDays = (d: DateKey, n: number): DateKey => formatDate(parseDate(d) + n);

/**
 * Evenly spread N days over a Monday-first week: floor((i + 0.5) * 7 / N) + 1.
 * 1 -> Thu, 2 -> Tue+Sat, 3 -> Tue+Thu+Sat, 4 -> Mon+Wed+Fri+Sun... deterministic; user can pick exact days instead.
 */
export function spreadWeekdays(count: number): number[] {
  const n = Math.max(1, Math.min(7, Math.round(count)));
  return Array.from({ length: n }, (_, i) => Math.floor(((i + 0.5) * 7) / n) + 1);
}

/** All occurrence dates of `rule` within [from, to] inclusive, ascending. */
export function expandOccurrences(rule: RecurrenceRule, from: DateKey, to: DateKey): DateKey[] {
  const f = parseDate(from);
  const t = parseDate(to);
  if (t < f) return [];
  const start = parseDate(rule.startDate);
  const end = 'endDate' in rule && rule.endDate ? parseDate(rule.endDate) : Infinity;
  const skip = new Set('exceptions' in rule && rule.exceptions ? rule.exceptions.map(parseDate) : []);
  const lo = Math.max(f, start);
  const hi = Math.min(t, end);
  const out: DateKey[] = [];
  if (hi < lo) return out;

  switch (rule.kind) {
    case 'once':
      if (start >= f && start <= t) out.push(rule.startDate);
      return out;
    case 'everyNDays': {
      const step = Math.max(1, Math.floor(rule.interval));
      const first = start + Math.ceil((lo - start) / step) * step;
      for (let d = first; d <= hi; d += step) if (!skip.has(d)) out.push(formatDate(d));
      return out;
    }
    case 'monthly': {
      const [sy, sm, sd] = rule.startDate.split('-').map(Number);
      const [fy, fm] = formatDate(lo).split('-').map(Number);
      for (let i = (fy - sy) * 12 + (fm - sm); ; i++) {
        const y = sy + Math.floor((sm - 1 + i) / 12), m = ((((sm - 1 + i) % 12) + 12) % 12) + 1;
        const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const d = Date.UTC(y, m - 1, Math.min(sd, last)) / MS_DAY;
        if (d > hi) break;
        if (d >= lo && !skip.has(d)) out.push(formatDate(d));
      }
      return out;
    }
    case 'weekdays':
    case 'perWeek': {
      const days = new Set(rule.kind === 'weekdays' ? rule.days.filter((x) => x >= 1 && x <= 7) : spreadWeekdays(rule.count));
      for (let d = lo; d <= hi; d++) if (days.has(isoWeekday(d)) && !skip.has(d)) out.push(formatDate(d));
      return out;
    }
  }
}

/**
 * Grow or shrink a set of weekdays to `count` days (the "3 times a week" stepper). Empty -> an even spread. Growing adds the free day
 * farthest from the chosen ones (so training days stay apart); shrinking drops the day closest to its neighbours. Keeps the user's picks otherwise.
 */
export function resizeWeekdays(days: number[], count: number): number[] {
  const n = Math.max(1, Math.min(7, Math.round(count)));
  let cur = [...new Set(days.filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b);
  if (!cur.length) return spreadWeekdays(n);
  const gap = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, 7 - d); };
  while (cur.length < n) {
    const free = [1, 2, 3, 4, 5, 6, 7].filter((d) => !cur.includes(d));
    const best = free.map((d) => ({ d, g: Math.min(...cur.map((c) => gap(c, d))) })).sort((a, b) => b.g - a.g || a.d - b.d)[0];
    cur = [...cur, best.d].sort((a, b) => a - b);
  }
  while (cur.length > n) {
    const worst = cur.map((d) => ({ d, g: Math.min(...cur.filter((c) => c !== d).map((c) => gap(c, d))) })).sort((a, b) => a.g - b.g || b.d - a.d)[0];
    cur = cur.filter((d) => d !== worst.d);
  }
  return cur;
}
