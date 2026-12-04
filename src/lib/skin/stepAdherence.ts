import type { DateKey } from '../db/entities.ts';

/**
 * How one skin step (the morning sunscreen) went, from the per-day steps records and the routine's completions.
 * A day she skipped the step on purpose is `skipped`: neither done nor missed (the report leaves it out of the days). Pure.
 */
export interface StepsRec { date?: DateKey; when?: string; stepsDone?: string[]; stepsSkipped?: string[] }
export interface Completion { itemId: string; date: DateKey; status?: string }

export function stepDays(
  recs: readonly StepsRec[], completions: readonly Completion[], ids: ReadonlySet<string>, when: 'am' | 'pm', range: { from: DateKey; to: DateKey },
): { done: number; skipped: number; since?: DateKey } {
  const byDate = new Map<DateKey, { done: boolean; skipped: boolean }>();
  const day = (d: DateKey) => { let x = byDate.get(d); if (!x) byDate.set(d, (x = { done: false, skipped: false })); return x; };
  const inR = (d?: DateKey): d is DateKey => !!d && d >= range.from && d <= range.to;
  for (const r of recs) if (r.when === when && inR(r.date)) {
    const x = day(r.date);
    if (r.stepsSkipped?.some((id) => ids.has(id))) x.skipped = true;
    if (r.stepsDone?.some((id) => ids.has(id))) x.done = true;
  }
  for (const c of completions) if (c.itemId === `skin-${when}` && c.status === 'done' && inR(c.date)) { const x = day(c.date); if (!x.skipped) x.done = true; } // a finished routine ticks what she did not skip
  let done = 0, skipped = 0, since: DateKey | undefined;
  for (const [d, x] of byDate) {
    if (x.skipped && !x.done) skipped++; else if (x.done) done++;
    if (!since || d < since) since = d;
  }
  return { done, skipped, since };
}
