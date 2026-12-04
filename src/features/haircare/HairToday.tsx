import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { happensOn, skippedIds, tickedIds } from '../../lib/careDays.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { routineMinutes } from '../../lib/hair/routine.ts';
import { TodayCard, type TodayStep } from '../routine/TodayCard.tsx';
import { addExtra, logWash, routineTo, saveRoutine, setScalp, skipStep, tapStep, washedToday, washOn } from './actions.ts';
import { ScalpRow } from './ScalpRow.tsx';
import { Plus } from 'lucide-react';
import { Button, Chip, TickMark } from '../../components/ui';
import { heatMaskSuggested } from '../../lib/hair/learn.ts';
import { addDays } from '../../lib/recurrence.ts';
import { effective, insertByRank } from '../../lib/hair/suggest.ts';
import { fullName } from '../products/draft.ts';
import { StepProductPicker } from '../routine/StepProductPicker.tsx';
import { hairAlso } from './dayRows.ts';
import { HairWhy } from './StepHowTo.tsx';
import { AlsoRow } from '../routine/AlsoRow.tsx';
import { lastWashText, OtherDays } from './FreeWash.tsx';
import { PLAIN, useHairSteps } from './useHairSteps.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { HeatNote } from './HeatNote.tsx';
import { useTicks, type Hair } from './hooks.ts';
import { hairRowText, phaseGroups, stepLabel } from './labels.ts';
import { HairReady, HairTypeQuestion } from './HairReady.tsx';
import { sparesOf, swapIn } from '../../lib/routine/spares.ts';
import { SparesRow } from '../routine/SparesRow.tsx';
import { eligible } from '../../lib/hair/suggest.ts';
import './strings.ts';

/** Today's hair as the shared today card. The header shows today's kind (Wash day, Mask day, Light day, Rest day); there is no switch. */
export function HairToday({ hair, date }: { hair: Hair; date?: DateKey }) {
  if (!hair.loading && (!date || date === hair.today) && hair.products.length === 0) return <HairReady hair={hair} />; // an empty shelf: add what she has; the routine card takes over by itself with the first product
  return <HairRoutine hair={hair} date={date} />;
}

function HairRoutine({ hair, date: dateProp }: { hair: Hair; date?: DateKey }) {
  const date = dateProp ?? hair.today;
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const done = useTicks(date, date).has(date);
  // "When I wash" has no plan, but the routine of what she uses is always here: the Wash day routine
  const day = hair.free ? { date, kind: 'wash' as const, mask: false, oil: false } : hair.days(date, 1)[0];
  const rest = day.kind === 'rest';
  const steps = hair.steps(day);
  const extras = hair.extras.filter((x) => happensOn(x.weekdays, date));
  const [pick, setPick] = useState<string | null>(null);
  const PICKABLE = ['shampoo', 'conditioner', 'mask', 'oil', 'scalp', 'leaveIn', 'heat', 'styling', 'dry'];
  const heatProduct = hair.products.find((p) => p.type === 'heat');
  // the mask suggestion counts the heat days BEFORE today, so it appears on the next open and never makes today's card grow on a tap
  const heatDays = Object.entries(hair.stepTicks).filter(([d, ids]) => d < date && ids.includes('also:heat')).map(([d]) => d);
  const suggestMask = heatMaskSuggested(heatDays, date, addDays(date, -6)) && !hair.extras.some((x) => /mask|maska/i.test(x.name)) && !day.mask;
  const sk = day.kind === 'wash' ? 'wash' : 'light';
  const sList = effective(hair.products, sk, hair.saved[sk], hair.ranOut);
  const spares = rest ? [] : sparesOf(hair.products, sList, (p) => eligible(p.type, sk)).map((sp) => ({ id: sp.product.id, label: sp.product.name, onSwap: () => void saveRoutine(sk, swapIn(sList, sp, (l, p) => insertByRank(l, p, sk)), hair.saved[sk], hair.products) }));
  const groups = phaseGroups(steps, day.kind === 'wash', t);
  const rows: TodayStep[] = [
    ...steps.map((s, i) => ({ id: s.product?.id ?? s.key, label: s.product ? fullName(s.product.name, s.product.info?.brand) : stepLabel(s, t), group: groups[i], ...hairRowText(s, t), onPick: !s.product && PICKABLE.includes(s.key) ? () => setPick(s.key) : undefined })),
    ...extras.map((x) => ({ id: `x:${x.id}`, label: x.name, sub: x.ids.map((id) => hair.products.find((p) => p.id === id)?.name).filter(Boolean).join(' · ') || undefined })),
  ];
  const all = rows.map((r) => r.id);
  const skipCtl = useRef<((id: string) => { skipped: boolean; onToggle: () => void }) | undefined>(undefined); // set below, once the day's rows exist (the step sheet reads it)
  const hs = useHairSteps(hair, (k, id) => (k === sk ? skipCtl.current?.(id) : undefined));
  const { rowProps, endProps } = useRowDrag(hs.reorderToday(sk, all), { cross: false, lengthOf: () => rows.length });
  const stepRows = rows.map((r) => (hs.lists[sk].some((p) => p.id === r.id) ? { ...r, onOpen: () => hs.open(sk, r.id), onRemove: () => hs.remove(sk, r.id) } : (r.onPick && (r.id === 'shampoo' || r.id === 'conditioner')) || PLAIN.includes(r.id) ? { ...r, onOpen: () => hs.openBasic(sk, r.id), onRemove: () => hs.removeBasicStep(sk, r.id) } : r));
  const also = hairAlso(hair, day, date, t);
  const everyId = [...all, ...also.map((a) => a.id)];
  const snap = { labels: { ...Object.fromEntries(rows.map((r) => [r.id, r.label])), 'also:heat': heatProduct ? `${t('hair.plan.heat')} · ${heatProduct.name}` : t('hair.plan.heat') }, dayKind: day.kind, mask: day.mask, oil: day.oil };
  const ticked = tickedIds(everyId, hair.stepTicks[date] ?? [], done, hair.stepSkips[date] ?? []);
  const skipped = skippedIds(everyId, hair.stepSkips[date] ?? []);
  skipCtl.current = (id) => ({ skipped: skipped.has(id), onToggle: () => void skipStep(date, everyId, id, snap) });
  const washed = hair.washes.includes(date);
  const [other, setOther] = useState(false);
  // When I wash: ticking the routine's steps one by one logs the wash too (one record, never a second)
  const allTicked = hair.free && all.length > 0 && all.every((id) => ticked.has(id));
  useEffect(() => { if (allTicked && !washed) void logWash(date); }, [allTicked, washed, date]);
  const tap = (id: string) => { void tapStep(date, everyId, id, snap); if (id === 'also:wash' && !ticked.has(id)) void washOn(date); /* a wash on an unscheduled day: the plan counts from it */ };
  const title = rest ? t('hair.kind.rest') : day.kind === 'wash' ? t(day.mask ? 'hair.hero.mask' : 'hair.kind.wash') : t('hair.kind.light');
  return (
    <>
      <TodayCard prefix="hair" title={title} sub={hair.free ? lastWashText(hair, t, i18n.language) : rest ? undefined : t('routine.minutes', { n: routineMinutes(steps) })}
        actions={hair.free ? (
          <button type="button" className="rt-rrow__tick" role="checkbox" aria-checked={washed || allTicked} aria-label={t('hair.free.today')} onClick={() => void washedToday(date, all, washed, snap)} data-testid="hair-washed-today"><TickMark /></button>
        ) : rest ? (
          <Chip onClick={() => void washOn(date)} data-testid="hair-add-wash-day">{t('hair.plan.wash')}</Chip>
        ) : undefined}
        headerExtra={hair.free ? <button type="button" className="ui-link rt-link rt-head__link" aria-expanded={other} onClick={() => setOther(!other)} data-testid="hair-other-day">{t('hair.free.other')}</button> : undefined} steps={stepRows} ticked={ticked} skipped={skipped} drag={{ list: sk, rowProps, endProps }} onAddStep={rest ? undefined : () => hs.openAdd(sk)}
        onToggle={(id) => void tapStep(date, everyId, id, snap)}
        onGuide={() => navigate(routineTo(false, search, date !== hair.today ? date : undefined))} onLazy={rest ? undefined : () => navigate(routineTo(true, search, date !== hair.today ? date : undefined))}>
        {day.kind === 'wash' && steps.length > 1 && <HairWhy steps={steps} />}
        <SparesRow prefix="hair" items={spares} />
        <AlsoRow prefix="hair" items={also} ticked={ticked} onToggle={tap} />
        {other && hair.free && <OtherDays hair={hair} />}
        {suggestMask && <div className="rt-also" data-testid="hair-heat-note"><span className="rt-also__label">{t('hair.heatNote.text', { count: heatDays.filter((d) => d >= addDays(date, -6)).length })}</span><div className="rt-also__chips"><Button size="sm" onClick={() => void addExtra(t('hair.plan.mask'))} data-testid="hair-heat-mask"><Plus className="nav-icon" aria-hidden="true" />{t('hair.heatNote.add')}</Button></div></div>}
        {hair.heatWarn && day.kind === 'wash' && <HeatNote />}
      </TodayCard>
      {pick && <StepProductPicker kind="hair" type={pick} title={t('routine.pick.title', { type: t(`hair.type.${pick}`) })} open onClose={() => setPick(null)}
        options={(hair.allProducts ?? hair.products).slice().sort((a, b) => (a.type === pick ? -1 : b.type === pick ? 1 : 0)).map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) }))}
        onPick={(id) => { const all = hair.allProducts ?? hair.products; const p = all.find((x) => x.id === id); const k = day.kind === 'wash' ? 'wash' : 'light'; if (p) void saveRoutine(k, insertByRank(effective(hair.products, k, hair.saved[k], hair.ranOut).filter((x) => x.id !== p.id), p, k), hair.saved[k], all); }} />}
      {hs.node}
    </>
  );
}
