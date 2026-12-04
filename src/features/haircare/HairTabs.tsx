import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DaySwitcher, SortableStack } from '../../components/ui';
import { addDays } from '../../lib/recurrence.ts';
import { normalFeel, recentFeels } from '../../lib/skin/tracker.ts';
import { CheckInCard, TrendCard } from '../routine/ProgressCard.tsx';
import { PlanAiCard } from '../routine/PlanAiCard.tsx';
import { addExtra, removeExtra, retitleItem, saveExtra, setFeel, setScalp, tapStep, toggleScalpMassage } from './actions.ts';
import { ScalpCard } from './ScalpRow.tsx';
import { hairRows } from './dayRows.ts';
import { fullName } from '../products/draft.ts';
import { daysText } from '../routine/dates.ts';
import type { RoutineRow } from '../routine/RoutinesCard.tsx';
import { ExtrasCard, RoutineCard, type PlanGroup, type PlanStep } from '../routine/StepsCard.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { Droplets, Sparkles } from 'lucide-react';
import { ExtraSheet } from '../routine/ExtraSheet.tsx';
import { PLAIN, useHairSteps } from './useHairSteps.tsx';
import { HairRoutineMore } from './RoutineMore.tsx';
import { hairSub, stepLabel } from './labels.ts';
import { DaySheet } from './DaySheet.tsx';
import { HairToday } from './HairToday.tsx';
import { useHair, useTicks, type Hair } from './hooks.ts';
import { MonthCard } from './MonthCard.tsx';
import { useHairShelf } from './ShelfCard.tsx';
import { WashDaysCard } from './WashDays.tsx';
import { hairHistory } from './history.ts';
import { HairPhotos, ShedCard } from './HairProgressCards.tsx';
import { CompareCard, HistoryCard } from '../routine/History.tsx';
import './strings.ts';

/** Hair care: the same pill sub-tabs and layout as Skin care (Today | Plan | Products | Progress), one export per tab. */
function Tab({ children }: { children: (hair: Hair) => ReactNode }) {
  const { i18n } = useTranslation();
  const hair = useHair();
  useEffect(() => { void retitleItem(); }, [i18n.language]);
  return <>{children(hair)}</>;
}

const hairDayStore = { day: null as string | null, today: null as string | null };
export function useSelectedHairDay(today: Hair['today']): [Hair['today'], (next: Hair['today']) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { hairDayStore.day = linked; hairDayStore.today = today; return linked; }
    if (hairDayStore.today === today && hairDayStore.day && hairDayStore.day <= today) return hairDayStore.day;
    hairDayStore.day = today; hairDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); hairDayStore.day = today; }
      hairDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: Hair['today']) => {
    const clamped = next > today ? today : next;
    hairDayStore.day = clamped; hairDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

export function HairTodayTab() { return <Tab>{(hair) => <TodayBody hair={hair} />}</Tab>; }
function TodayBody({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  const [day, setDay] = useSelectedHairDay(hair.today);
  return (
    <>
      <DaySwitcher day={day} today={hair.today} onChange={setDay} data-testid="hair-day" />
      <SortableStack pageId="haircare.today" className="rt-cols" testId="haircare" items={[
        { id: 'today', node: <div className="rt-grp"><HairToday hair={hair} date={day} /></div> },
        { id: 'scalp', node: <ScalpCard cur={hair.scalps[day]} onPick={(s) => void setScalp(day, s)} massage={!!hair.massages[day]} onToggleMassage={() => void toggleScalpMassage(day)} /> },
        { id: 'check', node: <CheckInCard prefix="hair" title={t('hair.check.title')} cur={normalFeel(hair.feels[day])} onPick={(k) => void setFeel(day, k)} /> },
      ]} />
    </>
  );
}

export function HairPlanTab() { return <Tab>{(hair) => <PlanBody hair={hair} />}</Tab>; }
/** `?day=YYYY-MM-DD` in the hash route (the Calendar's link), or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }
function PlanBody({ hair }: { hair: Hair }) {
  const { t, i18n } = useTranslation();
  const [day, setDay] = useState<string | null>(() => dayFromLink());
  const [openExtra, setOpenExtra] = useState<string | null>(null);
  const hs = useHairSteps(hair);
  const dayNow = hair.days(hair.today, 1)[0];
  const hr = hairRows(hair, dayNow, hair.today, t);
  const kindNow: 'wash' | 'light' = dayNow.kind === 'wash' ? 'wash' : 'light';
  const stepsOf = { wash: hair.steps({ ...dayNow, kind: 'wash' }), light: hair.steps({ ...dayNow, kind: 'light' }) };
  const groups: PlanGroup[] = (['wash', 'light'] as const).map((k) => ({
    id: k, label: t(`hair.edit.${k}`), icon: k === 'wash' ? Droplets : Sparkles, stepCount: stepsOf[k].length,
    onAddStep: () => hs.openAdd(k),
    steps: stepsOf[k].map((s, i): PlanStep => s.product
      ? { id: s.product.id, name: fullName(s.product.name, s.product.info?.brand), sub: [hairSub(s.product, t), (() => { const d = hs.daysOf(k, s.product!.id); return d?.length ? daysText(d, i18n.language, '') : ''; })()].filter(Boolean).join(' \u00b7 '), onOpen: () => hs.open(k, s.product!.id), onRemove: () => hs.remove(k, s.product!.id) }
      : { id: `${s.key}:${i}`, name: stepLabel(s, t), ...(PLAIN.includes(s.key) ? { onOpen: () => hs.openBasic(k, s.key), onRemove: () => hs.removeBasicStep(k, s.key) } : {}), ...(['shampoo', 'conditioner', 'mask', 'oil', 'scalp', 'leaveIn', 'heat', 'styling', 'dry'].includes(s.key) ? { onAdd: () => hs.addNew(k, s.key), ...(k === 'wash' && (s.key === 'shampoo' || s.key === 'conditioner') ? { onOpen: () => hs.openBasic(k, s.key), onRemove: () => hs.removeBasicStep(k, s.key) } : {}) } : {}) }),
  }));
  const extraRows: RoutineRow[] = hair.extras.map((x) => ({ id: x.id, name: x.name, sub: `${daysText(x.weekdays, i18n.language, t('routine.everyDay'))} \u00b7 ${t('routine.steps', { count: Math.max(1, x.ids.length) })}`, done: (hair.stepTicks[hair.today] ?? []).includes(`x:${x.id}`), onTick: () => void tapStep(hair.today, hr.everyId, `x:${x.id}`, hr.snap), onRemove: () => void removeExtra(x.id) }));
  const ex = hair.extras.find((x) => x.id === openExtra) ?? null;
  const dnd = useRowDrag(hs.drop({ wash: stepsOf.wash.map((s) => ({ id: s.product?.id })), light: stepsOf.light.map((s) => ({ id: s.product?.id })) }), { cross: false, lengthOf: (l) => stepsOf[l as 'wash' | 'light'].length });
  return (
    <>
      <div className="rt-plan" data-testid="hair-plan-wrap">
      <SortableStack pageId="haircare.plan" className="rt-cols" testId="hair-plan" items={[
        { id: 'plan-ai', node: <PlanAiCard domain="hair" /> },
        ...groups.map((g) => ({ id: `routine-${g.id}`, node: <RoutineCard prefix="hair" group={g} dnd={dnd} /> })), // the routine cards are stack items too, so they pack with everything else (no hole under the shorter one)
        { id: 'wash', node: <WashDaysCard hair={hair} /> },
        { id: 'routines', node: <ExtrasCard prefix="hair" extras={extraRows} onOpenExtra={setOpenExtra} onAddRoutine={() => void addExtra().then((id) => { if (id) setOpenExtra(id); })} more={<HairRoutineMore hair={hair} />} /> },
        ...(hair.free ? [] : [
          { id: 'month', node: <MonthCard hair={hair} onDay={setDay} /> },
        ]),
      ]} />
      </div>
      {hs.node}
      <ExtraSheet prefix="hair" x={ex ? { id: ex.id, name: ex.name, weekdays: ex.weekdays, ids: ex.ids } : null} onClose={() => setOpenExtra(null)} shelf={hair.products.map((p) => ({ id: p.id, name: p.name }))} hasWhen={false}
        onSave={(patch) => ex && void saveExtra(ex.id, patch)} onRemove={() => ex && void removeExtra(ex.id)}
        done={ex ? (hair.stepTicks[hair.today] ?? []).includes(`x:${ex.id}`) : false}
        onDone={ex ? () => { void tapStep(hair.today, hr.everyId.includes(`x:${ex.id}`) ? hr.everyId : [...hr.everyId, `x:${ex.id}`], `x:${ex.id}`, hr.snap); } : undefined} />
      <DaySheet hair={hair} date={day} onClose={() => setDay(null)} />
    </>
  );
}

export function HairProductsTab() { return <Tab>{(hair) => <HairProductsBody hair={hair} />}</Tab>; }
function HairProductsBody({ hair }: { hair: Hair }) {
  const shelf = useHairShelf(hair);
  return (
    <>
      <SortableStack pageId="haircare.products" className="rt-cols" testId="hair-products" items={[
        { id: 'shelf', node: shelf.shelf },
        { id: 'tobuy', node: shelf.buy },
        { id: 'suggest', node: shelf.after },
      ]} />
      {shelf.sheets}
    </>
  );
}
export function HairProgressTab() { return <Tab>{(hair) => <ProgressBody hair={hair} />}</Tab>; }
function ProgressBody({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  const [day, setDay] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useSelectedHairDay(hair.today);
  const from = addDays(hair.today, -365);
  const routineTicks = useTicks(from, hair.today);
  const ticks = hair.washes.length ? new Set([...routineTicks, ...hair.washes]) : routineTicks; // a logged wash is a done day (also after switching back to a plan)
  const { data, lineOf } = hairHistory(hair, ticks, from, t);
  return (
    <>
      <DaySwitcher day={selectedDay} today={hair.today} onChange={setSelectedDay} data-testid="hair-progress-day" />
      <SortableStack pageId="haircare.progress" className="rt-cols" testId="hair-progress" items={[
        { id: 'history', node: <HistoryCard prefix="hair" today={hair.today} data={data} lineOf={lineOf} onOpen={setDay} /> },
        { id: 'compare', node: <CompareCard prefix="hair" today={hair.today} data={data} /> },
        { id: 'shed', node: <ShedCard hair={hair} /> },
        { id: 'photos', node: <HairPhotos hair={hair} selectedDate={selectedDay} onDateChange={setSelectedDay} /> },
        { id: 'trend', node: <TrendCard prefix="hair" title={t('routine.progress.title')} series={recentFeels(hair.feels, hair.today, 30)} /> },
      ]} />
      <DaySheet hair={hair} date={day} onClose={() => setDay(null)} />
    </>
  );
}
export { HairNeedlingTab } from './HairNeedling.tsx';
