import { addMonths, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { DateKey, SkinProduct } from '../db/entities.ts';
import { paoOf } from './catalog.ts';

export type ExpiryStatus = 'unopened' | 'good' | 'soon' | 'expired';
export interface Expiry { status: ExpiryStatus; /** the day the period after opening ends (opened products only) */ on?: DateKey; days?: number }
/** A product counts as "soon" this many days before its period after opening ends. */
export const SOON_DAYS = 30;

/** Opened date + period after opening -> good / soon / expired. Not opened = no clock yet. */
export function expiryOf(p: Pick<SkinProduct, 'type' | 'openedOn' | 'paoMonths'>, today: DateKey): Expiry {
  if (!p.openedOn) return { status: 'unopened' };
  const on = format(addMonths(parseISO(p.openedOn), paoOf(p)), 'yyyy-MM-dd');
  const days = differenceInCalendarDays(parseISO(on), parseISO(today));
  return { status: days < 0 ? 'expired' : days <= SOON_DAYS ? 'soon' : 'good', on, days };
}
