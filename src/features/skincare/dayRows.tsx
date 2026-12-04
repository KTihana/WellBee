import { spfNote, typeIsObvious } from '../../lib/products/obvious.ts';
import type { TFunction } from 'i18next';
import '../products/strings.ts';
import { fullName } from '../products/draft.ts';
import { happensOn, skippedIds, tickedIds } from '../../lib/careDays.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import type { RoutineStep, When } from '../../lib/skin/routine.ts';
import type { TodayStep } from '../routine/TodayCard.tsx';
import type { Skin } from './hooks.ts';
import { stepLabel } from './labels.ts';
import { ActiveTag } from './ProductLine.tsx';
import { spfTextOf } from '../../lib/skin/spf.ts';
import { stepClash, skinNote } from '../../lib/skin/layering.ts';
import './layerStrings.ts';

/** The rows of one routine on one date (steps from the shelf and plan, plus that day's extra routines), what is ticked, and the snapshot stored with the ticks. Shared by the Today card and the day sheet. */
export function skinDayRows(skin: Skin, date: DateKey, w: When, done: boolean, t: TFunction, pick?: (type: string) => void) {
  const plan = skin.nights(date, 1)[0];
  const steps: RoutineStep[] = skin.steps(w, false, w === 'am' ? 'C' : plan.night, date).filter((s) => s.key !== 'buffer' && !s.addon);
  const rows: TodayStep[] = [
    ...steps.map((s) => ({ id: s.product?.id ?? s.key, label: s.product ? fullName(s.product.name, s.product.info?.brand) : stepLabel(s, t), sub: s.product ? stepSub(s.product, t) : undefined, clash: s.product && w === 'pm' && !s.product.area ? clashOf(s.product, skin.routineProducts, steps.flatMap((x) => (x.product ? [x.product] : [])), t) : undefined, tag: <ActiveTag step={s} t={t} />, onPick: !s.product && pick ? () => pick(s.type) : undefined })),
    ...skin.extras.filter((x) => x.when === w && happensOn(x.weekdays, date)).map((x) => ({ id: `x:${x.id}`, label: x.name, sub: x.ids.map((id) => skin.products.find((p) => p.id === id)?.name).filter(Boolean).join(' · ') || undefined })),
  ];
  const all = rows.map((r) => r.id);
  const also = skin.extras.filter((x) => x.when === w && !happensOn(x.weekdays, date)).map((x) => ({ id: `x:${x.id}`, label: x.name }));
  const everyId = [...all, ...also.map((a) => a.id)];
  const skippedList = skin.stepSkips[`${date}:${w}`] ?? [];
  const ticked = tickedIds(everyId, skin.stepTicks[`${date}:${w}`] ?? [], done, skippedList);
  const skipped = skippedIds(everyId, skippedList);
  const snap = { labels: Object.fromEntries(rows.map((r) => [r.id, r.label])), night: plan.night };
  return { plan, steps, rows, all, also, everyId, ticked, skipped, snap };
}

/** The product's type, plus one note only where it matters: "On damp skin" (hydrators) or "On dry skin" (retinoids). */
export function stepSub(p: NonNullable<RoutineStep['product']>, t: TFunction): string {
  if (p.ranOutAt) return t('ranOut.button'); // used up: the step stays until she removes it or buys a new one
  const typeKey = p.area ? `skin.addon.${p.area}` : `skin.type.${p.type}`;
  const type = typeIsObvious(p.name, typeKey) ? '' : t(typeKey);
  const n = p.area ? null : skinNote(p);
  return [p.type === 'spf' && spfTextOf(p) ? '' : type, spfNote(p.name, spfTextOf(p)), n ? t(`skin.layer.${n.note}`) : ''].filter(Boolean).join(' \u00b7 ');
}

/** The one short clash line for a step (partner on the shelf, kept off this night by the plan) and the key of its Why?. */
export function clashOf(p: NonNullable<RoutineStep['product']>, shelf: readonly NonNullable<RoutineStep['product']>[], routine: readonly NonNullable<RoutineStep['product']>[], t: TFunction): { text: string; why: string } | undefined {
  const c = stepClash(p, shelf, routine);
  return c ? { text: t('skin.layer.notWith', { x: t(`skin.layer.other.${c.other}`) }), why: `skin.clash.${c.pair === 'clashRetinoidAcid' ? 'retinoidAcid' : 'retinoidBpo'}Why` } : undefined;
}
