import type { TFunction } from 'i18next';
import { happensOn, skippedIds, tickedIds } from '../../lib/careDays.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { showHeat } from '../../lib/hair/ready.ts';
import { maskIsConditioner } from '../../lib/hair/routine.ts';
import type { PlannedDay } from '../../lib/hair/schedule.ts';
import type { AlsoItem } from '../routine/AlsoRow.tsx';
import type { TodayStep } from '../routine/TodayCard.tsx';
import type { Hair } from './hooks.ts';
import { hairRowText, phaseGroups, stepLabel } from './labels.ts';
import { fullName } from '../products/draft.ts';

/** "Also today" chips for a hair day: what she may have done that the plan did not schedule (a wash, a mask, the oil) and her extra routines of other days. */
export function hairAlso(hair: Hair, day: PlannedDay, date: DateKey, t: TFunction): AlsoItem[] {
  const has = (type: string) => hair.products.some((p) => p.type === type);
  const out: AlsoItem[] = showHeat(hair.heat) ? [{ id: 'also:heat', label: t('hair.plan.heat') }] : []; // heat only when she uses it (her switch or a heat protectant on the shelf)
  if (day.kind !== 'wash') out.push({ id: 'also:wash', label: t('hair.plan.wash') });
  if (has('mask') && !day.mask && !maskIsConditioner(hair.products, hair.saved.wash)) out.push({ id: 'also:mask', label: t('hair.plan.mask') });
  for (const x of hair.extras) if (!happensOn(x.weekdays, date)) out.push({ id: `x:${x.id}`, label: x.name });
  return out;
}

/** The rows of a hair day, what is ticked and the snapshot stored with the ticks (the Plan tab ticks a whole routine with the same state as the Today card). */
export function hairRows(hair: Hair, day: PlannedDay, date: DateKey, t: TFunction) {
  const rows = [
    ...hair.steps(day).map((s) => ({ id: s.product?.id ?? s.key, label: s.product ? fullName(s.product.name, s.product.info?.brand) : s.key })),
    ...hair.extras.filter((x) => happensOn(x.weekdays, date)).map((x) => ({ id: `x:${x.id}`, label: x.name })),
  ];
  const all = rows.map((r) => r.id);
  const also = hairAlso(hair, day, date, t);
  return { rows, all, everyId: [...all, ...also.map((a) => a.id)], snap: { labels: Object.fromEntries(rows.map((r) => [r.id, r.label])), dayKind: day.kind, mask: day.mask, oil: day.oil } };
}

/** One hair day as the day sheet shows it (steps with their product type, her extra routines, "Also" chips, what is ticked and the snapshot stored with the ticks). Shared by the Plan day sheet and the Calendar. */
export function hairDayRows(hair: Hair, date: DateKey, done: boolean, t: TFunction) {
  const day = hair.days(date, 1)[0];
  const steps = hair.steps(day);
  const groups = phaseGroups(steps, day.kind === 'wash', t);
  const rows: TodayStep[] = [
    ...steps.map((s, i) => ({ id: s.product?.id ?? s.key, label: s.product ? fullName(s.product.name, s.product.info?.brand) : stepLabel(s, t), group: groups[i], ...hairRowText(s, t) })),
    ...hair.extras.filter((x) => happensOn(x.weekdays, date)).map((x) => ({ id: `x:${x.id}`, label: x.name, sub: x.ids.map((id) => hair.products.find((p) => p.id === id)?.name).filter(Boolean).join(' \u00b7 ') || undefined })),
  ];
  const all = rows.map((r) => r.id);
  const also = hairAlso(hair, day, date, t);
  const everyId = [...all, ...also.map((a) => a.id)];
  const skippedList = hair.stepSkips[date] ?? [];
  const ticked = tickedIds(everyId, hair.stepTicks[date] ?? [], done, skippedList);
  const skipped = skippedIds(everyId, skippedList);
  const snap = { labels: Object.fromEntries(rows.map((r) => [r.id, r.label])), dayKind: day.kind, mask: day.mask, oil: day.oil };
  return { day, rows, all, also, everyId, ticked, skipped, snap };
}
