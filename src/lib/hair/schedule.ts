import type { DateKey } from '../db/entities.ts';
import type { HairType } from '../db/hair-entities.ts';
import { addDays, parseDate } from '../recurrence.ts';
import { DEFAULT_EVERY, EVERY_BY_TYPE, MAX_EVERY, MIN_EVERY } from './catalog.ts';

/** wash = a wash day; light = no wash, but the shelf has light care (leave-in, scalp serum, dry shampoo); rest = nothing needed. */
export type DayKind = 'wash' | 'light' | 'rest';
export interface PlannedDay { date: DateKey; kind: DayKind; /** a mask replaces the conditioner today */ mask: boolean; /** pre-wash oil today */ oil: boolean }
export interface PlanInput {
  start: DateKey;
  days: number;
  /** a wash day the rest are counted from */
  anchor: DateKey;
  /** wash every N days */
  every: number;
  /** "When I wash": nothing is planned, every day is a light or rest day (washes are logged as they happen) */
  free?: boolean;
  /** what the shelf offers: a mask / oil only appears on the plan when she has one; light care when she has a light product */
  have: { mask: boolean; oil: boolean; light: boolean };
}

export const clampEvery = (n: number): number => Math.min(MAX_EVERY, Math.max(MIN_EVERY, Math.round(n)));
/** Wash interval: her own choice, else from her hair type, else every 3 days. */
export const everyOf = (s: { every?: number; hairType?: HairType } | undefined): number => clampEvery(s?.every ?? (s?.hairType ? EVERY_BY_TYPE[s.hairType] : DEFAULT_EVERY));
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Masks and oil about once a week: every `round(7 / N)`-th wash gets the mask, the one in the middle of that run gets the oil. */
export const weeklyEvery = (every: number): number => Math.max(1, Math.round(7 / every));

/**
 * The wash plan, pure. Wash days are `anchor + k * every`. The mask goes on every m-th wash (m = washes per week, at least 1) and the pre-wash oil
 * on a different wash of that run when washes are less than weekly, so the two are spaced out by themselves. Non-wash days are light or rest.
 */
export function planDays({ start, days, anchor, every, free, have }: PlanInput): PlannedDay[] {
  if (free) return Array.from({ length: days }, (_, i) => ({ date: addDays(start, i), kind: have.light ? 'light' as const : 'rest' as const, mask: false, oil: false }));
  const n = clampEvery(every);
  const m = weeklyEvery(n);
  const offset = m >= 2 ? m >> 1 : 0;
  const a = parseDate(anchor);
  const out: PlannedDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const diff = parseDate(date) - a;
    if (mod(diff, n) !== 0) { out.push({ date, kind: have.light ? 'light' : 'rest', mask: false, oil: false }); continue; }
    const k = Math.round((diff - mod(diff, n)) / n);
    out.push({ date, kind: 'wash', mask: have.mask && mod(k, m) === 0, oil: have.oil && mod(k, m) === offset });
  }
  return out;
}
