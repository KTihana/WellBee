import type { TFunction } from 'i18next';
import type { HistDay } from '../../lib/careHistory.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { normalFeel } from '../../lib/skin/tracker.ts';
import type { Hair } from './hooks.ts';

/** Every day with something logged: wash day (when checked), steps ticked, the check-in; in plan mode, the kind of day (wash, mask, oil) as it was that day. */
export function hairHistory(hair: Hair, done: ReadonlySet<DateKey>, from: DateKey, t: TFunction): { data: Record<DateKey, HistDay>; lineOf: (d: DateKey) => string } {
  const washedSet = new Set(hair.washes);
  const dates = new Set<DateKey>([...done, ...washedSet, ...Object.keys(hair.feels)]);
  for (const k of Object.keys(hair.stepTicks)) if (hair.stepTicks[k].length) dates.add(k);
  const data: Record<DateKey, HistDay> = {};
  for (const d of dates) {
    if (d < from || d > hair.today) continue;
    data[d] = { status: done.has(d) || washedSet.has(d) ? 'done' : (hair.stepTicks[d]?.length ?? 0) > 0 ? 'partial' : 'none', face: normalFeel(hair.feels[d]) };
  }
  const lineOf = (d: DateKey): string => {
    const washed = washedSet.has(d);
    const s = hair.daySnaps[d];
    const kind = hair.free
      ? (washed ? t('hair.kind.wash') : '')
      : (washed ? t('hair.kind.wash') : s ? (s.kind === 'wash' ? t(s.mask ? 'hair.hero.mask' : 'hair.kind.wash') : t(s.kind === 'light' ? 'hair.kind.light' : 'hair.kind.rest')) : '');
    const nSkip = hair.stepSkips[d]?.length ?? 0;
    const state = done.has(d) ? t('routine.hist.done') + (nSkip ? `, ${t('routine.hist.skipped', { count: nSkip })}` : '') : hair.stepTicks[d]?.length ? t('routine.steps', { count: hair.stepTicks[d].length }) : '';
    const f = normalFeel(hair.feels[d]);
    return [[kind, state].filter(Boolean).join(' · '), f && t(`today.mood.level.${f}`)].filter(Boolean).join(' · ');
  };
  return { data, lineOf };
}
