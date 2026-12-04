import type { TFunction } from 'i18next';
import type { HistDay } from '../../lib/careHistory.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { addDays } from '../../lib/recurrence.ts';
import { normalFeel } from '../../lib/skin/tracker.ts';
import type { Skin } from './hooks.ts';

/** Every day with something logged, from the ticks (calendar completions), the steps ticked, check-ins, sessions and massages. Per day, never overwritten by later days. */
export function skinHistory(skin: Skin, ticks: { am: ReadonlySet<DateKey>; pm: ReadonlySet<DateKey> }, from: DateKey, t: TFunction): { data: Record<DateKey, HistDay>; lineOf: (d: DateKey) => string } {
  const dates = new Set<DateKey>([...ticks.am, ...ticks.pm, ...Object.keys(skin.feels), ...Object.keys(skin.massages), ...skin.treatments.filter((e) => e.kind === 'microneedling').map((e) => e.date)]);
  for (const k of Object.keys(skin.stepTicks)) if (skin.stepTicks[k].length) dates.add(k.slice(0, 10));
  const sessions = new Set(skin.treatments.filter((e) => e.kind === 'microneedling').map((e) => e.date));
  const steps = (d: DateKey, w: 'am' | 'pm') => skin.stepTicks[`${d}:${w}`]?.length ?? 0;
  const data: Record<DateKey, HistDay> = {};
  for (const d of dates) {
    if (d < from || d > skin.today) continue;
    const done = ticks.am.has(d) || ticks.pm.has(d);
    data[d] = { status: done ? 'done' : steps(d, 'am') + steps(d, 'pm') > 0 ? 'partial' : 'none', face: normalFeel(skin.feels[d]), extra: sessions.has(d) || !!skin.massages[d] };
  }
  const lineOf = (d: DateKey): string => {
    const skip = (w: 'am' | 'pm') => { const n = skin.stepSkips[`${d}:${w}`]?.length ?? 0; return n ? `, ${t('routine.hist.skipped', { count: n })}` : ''; };
    const part = (w: 'am' | 'pm') => (ticks[w].has(d) ? `${t(`routine.hist.${w === 'am' ? 'morning' : 'evening'}`)} ${t('routine.hist.done')}${skip(w)}` : steps(d, w) ? `${t(`routine.hist.${w === 'am' ? 'morning' : 'evening'}`)} ${t('routine.steps', { count: steps(d, w) })}` : '');
    const f = normalFeel(skin.feels[d]);
    return [part('am'), part('pm'), f && t(`today.mood.level.${f}`), sessions.has(d) && t('skin.treat.due'), skin.massages[d] && t('skin.massage.loggedMin', { n: skin.massages[d] })].filter(Boolean).join(' · ');
  };
  return { data, lineOf };
}
export const yearAgo = (today: DateKey): DateKey => addDays(today, -365);
