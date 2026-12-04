/**
 * Edits to ONE day of the skin routine, pure. They never change the base routine: a day record holds the shelf products added for that day and her order for
 * that day; a skipped step is the existing `skip:<date>` row and a swapped night the existing `swap:<date>` row. "Every <weekday>" edits go to the weekly plan
 * instead (the routine's own days per step), through the day helpers below.
 */
import type { SkinProduct } from '../db/entities.ts';
import { rankOf } from './layering.ts';
import { stepFor, type RoutineStep, type When } from './routine.ts';

export interface DayOverride { added: { am: string[]; pm: string[] }; order: { am?: string[]; pm?: string[] } }
export const emptyDay = (): DayOverride => ({ added: { am: [], pm: [] }, order: {} });
export const hasDayEdits = (o: DayOverride | undefined): boolean => !!o && (o.added.am.length > 0 || o.added.pm.length > 0 || !!o.order.am?.length || !!o.order.pm?.length);

const idOf = (s: RoutineStep): string => s.product?.id ?? s.key;

/** The steps of a day with her edits for that day: added products slot in by layering rank, then her order for the day is followed. */
export function applyDay(steps: readonly RoutineStep[], ov: DayOverride | undefined, products: readonly SkinProduct[], when: When): RoutineStep[] {
  if (!ov) return [...steps];
  let out = [...steps];
  for (const id of ov.added[when]) {
    const p = products.find((x) => x.id === id);
    if (!p || out.some((s) => s.product?.id === id)) continue;
    const i = out.findIndex((s) => s.product && rankOf(s.product) > rankOf(p));
    out.splice(i < 0 ? out.length : i, 0, stepFor(p));
  }
  const order = ov.order[when];
  if (order?.length) {
    const ids = new Set(order);
    const slots = out.map((s, i) => (ids.has(idOf(s)) ? i : -1)).filter((i) => i >= 0);
    const sorted = out.filter((s) => ids.has(idOf(s))).sort((a, b) => order.indexOf(idOf(a)) - order.indexOf(idOf(b)));
    out = out.slice();
    slots.forEach((slot, k) => { out[slot] = sorted[k]; });
  }
  return out;
}

/* ---- "Every <weekday>": the routine's own days for a step (ISO 1..7). No days = every day. ---- */
const ALL = [1, 2, 3, 4, 5, 6, 7];
export const daysWithout = (cur: readonly number[] | undefined, wd: number): number[] => (cur?.length ? [...cur] : ALL).filter((d) => d !== wd);
export const daysWith = (cur: readonly number[] | undefined, wd: number): number[] => [...new Set([...(cur?.length ? cur : []), wd])].sort((a, b) => a - b);
/** Days left after "never on <wd>": none left = the step is not on the weekly plan any more. */
export const normalizeDays = (days: readonly number[]): number[] | undefined => (days.length === 0 || days.length === 7 ? undefined : [...days]);
