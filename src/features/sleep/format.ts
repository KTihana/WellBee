import type { TFunction } from 'i18next';
import { hm } from '../../lib/sleep.ts';

/** "7 h 30 min", "8 h", "45 min". */
export function lenText(t: TFunction, min: number): string {
  const { h, m } = hm(min);
  if (!h) return t('sleep.min', { m });
  return m ? t('sleep.hm', { h, m }) : t('sleep.h', { h });
}

import { addDays } from '../../lib/recurrence.ts';

/** Which night this is, in plain words and with no date fields: "Last night (Wed -> Thu)" or "Night Tue -> Wed". The night belongs to the morning it ends on. */
export function nightLabel(t: TFunction, lang: string, wakeDay: string, today: string): string {
  const wd = (d: string) => new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(`${d}T12:00:00`));
  return t(wakeDay === today ? 'sleep.nightLast' : 'sleep.nightOf', { from: wd(addDays(wakeDay, -1)), to: wd(wakeDay) });
}
