import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { DateKey, SkinProduct } from '../db/entities.ts';

export const PATCH_DAYS = 3;
export const BUILDUP_DAYS = 14;
export type PatchState = { state: 'none' } | { state: 'testing'; day: number } | { state: 'buildup'; day: number } | { state: 'done' };

/** A 3-day patch test, then a gradual build-up (actives once a week) for two weeks. The product stays out of the routine while it is being tested. */
export function patchState(p: Pick<SkinProduct, 'patchOn'>, today: DateKey): PatchState {
  if (!p.patchOn) return { state: 'none' };
  const d = differenceInCalendarDays(parseISO(today), parseISO(p.patchOn));
  if (d < 0) return { state: 'none' };
  if (d < PATCH_DAYS) return { state: 'testing', day: d + 1 };
  if (d < PATCH_DAYS + BUILDUP_DAYS) return { state: 'buildup', day: d - PATCH_DAYS + 1 };
  return { state: 'done' };
}
export const isTesting = (p: Pick<SkinProduct, 'patchOn'>, today: DateKey) => patchState(p, today).state === 'testing';
