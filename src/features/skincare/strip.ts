import type { TFunction } from 'i18next';
import { weekdayOf } from '../../lib/careDays.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { nextNeedle } from '../../lib/skin/treatments.ts';
import type { StripDay } from '../routine/WeekStrip.tsx';
import type { Skin } from './hooks.ts';

/** The strip lines for `count` days from `from`: what is special each day (retinol, exfoliate, days she set, extra routines, a microneedling session), else the basics. */
export function skinStrip(skin: Skin, t: TFunction, from: DateKey, count: number, ticks: { am: ReadonlySet<DateKey>; pm: ReadonlySet<DateKey> }): StripDay[] {
  const due = nextNeedle(skin.treatments)?.due;
  return skin.nights(from, count).map((n) => {
    const names: string[] = [];
    for (const w of ['am', 'pm'] as const) for (const s of skin.steps(w, false, n.night, n.date)) {
      const mine = !!s.product && !!skin.saved[w]?.days?.[s.product.id]?.length;
      if (s.key === 'active' || mine) { const label = s.key === 'active' ? t(`skin.special.${s.type}`) : s.product!.name; if (!names.includes(label)) names.push(label); }
    }
    for (const x of skin.extras) if (x.weekdays.includes(weekdayOf(n.date)) && !names.includes(x.name)) names.push(x.name);
    if (due === n.date) names.unshift(t('skin.treat.due'));
    const basic = names.length === 0;
    const line = basic ? (n.reason ? t(n.reason === 'period' ? 'routine.next7.gentle' : 'routine.next7.settling') : t('routine.next7.basics')) : names.join(' · ');
    return { date: n.date, line, basic, today: n.date === skin.today, done: ticks.am.has(n.date) || ticks.pm.has(n.date) };
  });
}
