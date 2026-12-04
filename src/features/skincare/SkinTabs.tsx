import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { DaySwitcher, SortableStack } from '../../components/ui';
import { useSectionOn } from '../../lib/sections.ts';
import { addDays } from '../../lib/recurrence.ts';
import { normalFeel, recentFeels, weekOf } from '../../lib/skin/tracker.ts';
import { CheckInCard, TrendCard } from '../routine/ProgressCard.tsx';
import { PlanAiCard } from '../routine/PlanAiCard.tsx';
import { WeekStrip } from '../routine/WeekStrip.tsx';
import { addExtra, retitleItems, saveExtra, setFeel, tapStep } from './actions.ts';
import { removeExtra } from './actions.ts';
import { daysText, dowText } from '../routine/dates.ts';
import type { RoutineRow } from '../routine/RoutinesCard.tsx';
import { ExtrasCard, RoutineCard, type PlanGroup, type PlanStep } from '../routine/StepsCard.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { Moon, Sun } from 'lucide-react';
import { ExtraSheet } from '../routine/ExtraSheet.tsx';
import { useSkinSteps } from './useSkinSteps.tsx';
import { moveStepTo } from './actions.ts';
import { SkinRoutineMore } from './RoutineMore.tsx';
import { SkinLevelRow } from './LevelRow.tsx';
import { clashOf } from './dayRows.tsx';
import { stepSub } from './dayRows.tsx';
import { skinDayRows } from './dayRows.tsx';
import type { When } from '../../lib/skin/routine.ts';
import { NightGlyph } from './NightGlyph.tsx';
import { DaySheet } from './DaySheet.tsx';
import { useSkin, useTicks, type Skin } from './hooks.ts';
import { useMasksSection } from './MasksTab.tsx';
import { MassageCard } from './MassageCard.tsx';
import { MassageGuide } from './MassageGuide.tsx';
import { MonthCard } from './MonthCard.tsx';
import { PhotosCard } from './PhotosCard.tsx';
import { useSkinShelf } from './ShelfCard.tsx';
import { SkinToday as TodayCards } from './SkinToday.tsx';
import { skinStrip } from './strip.ts';
import { skinHistory, yearAgo } from './history.ts';
import { CompareCard, HistoryCard } from '../routine/History.tsx';
import { MicroneedlingCard } from './TreatmentsCard.tsx';
import { NeedleDepths, NeedleGuide } from './NeedleGuide.tsx';
import { NeedlePhotos } from './NeedlePhotos.tsx';
import { SessionsCard } from './NeedleSessions.tsx';
import { RednessCard } from './RednessCard.tsx';
import { previewSteps } from '../../lib/skin/ready.ts';
import { basicGone, forNight } from '../../lib/skin/suggest.ts';
import type { SkinNight, SkinProductType } from '../../lib/db/entities.ts';
import './nightStrings.ts';
import './strings.ts';
import './moreStrings.ts';

/**
 * Skin care: pill sub-tabs like Nutrition (Today | Plan | Products | Progress | Massage | Masks | Microneedling), one export per tab. Each piece of info or control appears once per tab.
 * Phone = one stack; wide = two columns with the same gap.
 */
function Tab({ children }: { children: (skin: Skin) => ReactNode }) {
  const { i18n } = useTranslation();
  const skin = useSkin();
  const on = useSectionOn('skincare');
  useEffect(() => { void retitleItems(); }, [i18n.language]);
  if (!on) return <Navigate to="/" replace />; // Skin care is switched off in Customize
  return <>{children(skin)}</>;
}

const skinDayStore = { day: null as string | null, today: null as string | null };
function useSelectedSkinDay(today: Skin['today']): [Skin['today'], (next: Skin['today']) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { skinDayStore.day = linked; skinDayStore.today = today; return linked; }
    if (skinDayStore.today === today && skinDayStore.day && skinDayStore.day <= today) return skinDayStore.day;
    skinDayStore.day = today; skinDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); skinDayStore.day = today; }
      skinDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: Skin['today']) => {
    const clamped = next > today ? today : next;
    skinDayStore.day = clamped; skinDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

export function SkinTodayTab() {
  return <Tab>{(skin) => <TodayBody skin={skin} />}</Tab>;
}
function TodayBody({ skin }: { skin: Skin }) {
  const { t } = useTranslation();
  const [day, setDay] = useSelectedSkinDay(skin.today);
  return (
    <>
      <DaySwitcher day={day} today={skin.today} onChange={setDay} data-testid="skin-day" />
      <SortableStack pageId="skincare.today" className="rt-cols" testId="skincare" items={[
        { id: 'today', node: <div className="rt-grp"><TodayCards skin={skin} date={day} /></div> },
        { id: 'redness', node: <RednessCard skin={skin} today={day} className="rt-o3" /> },
        { id: 'check', node: <CheckInCard prefix="skin" title={t('skin.check.title')} cur={normalFeel(skin.feels[day])} onPick={(k) => void setFeel(day, k)} /> },
      ]} />
    </>
  );
}

export function SkinPlanTab() {
  return <Tab>{(skin) => <PlanBody skin={skin} />}</Tab>;
}
/** `?day=YYYY-MM-DD` in the hash route (the Calendar's link), or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }
function PlanBody({ skin }: { skin: Skin }) {
  const { t, i18n } = useTranslation();
  const [day, setDay] = useState<string | null>(() => dayFromLink()); // from the Calendar's "Open in Skincare": ?day=YYYY-MM-DD opens that day
  const [openExtra, setOpenExtra] = useState<string | null>(null);
  const ss = useSkinSteps(skin);
  const week = weekOf(skin.today);
  const ticks = useTicks(week[0], week[6]);
  const todayTicks = useTicks(skin.today, skin.today);
  // The Evening card lists ONE night's steps (tonight, or the day she picked in the week row): one active at most, the other actives wait for their nights
  const [planDate, setPlanDate] = useState<string | null>(null);
  const week7 = skin.nights(skin.today, 7);
  const shownDate = week7.some((n) => n.date === planDate) ? planDate! : skin.today;
  const shownNight = week7.find((n) => n.date === shownDate)?.night ?? 'C';
  const pmGone = (ty: SkinProductType) => basicGone(ty, skin.saved.pm, skin.products);
  const pmOf = (night: SkinNight, date: string) => previewSteps(forNight(ss.lists.pm, night, 'pm', skin.alsoPm(date)), 'pm', pmGone);
  const previews = { am: previewSteps(ss.lists.am, 'am', (ty) => basicGone(ty, skin.saved.am, skin.products)), pm: pmOf(shownNight, shownDate) };
  const pmGhosts = Math.max(...week7.map((n) => pmOf(n.night, n.date).length));
  const weekChips = week7.map((n) => ({ id: n.date, top: dowText(n.date, i18n.language, 'short'), bottom: <NightGlyph night={n.night} />, on: n.date === shownDate, today: n.date === skin.today, label: t('skin.night.show', { day: dowText(n.date, i18n.language, 'long') }), onPick: () => setPlanDate(n.date) }));
  const groups: PlanGroup[] = (['am', 'pm'] as const).map((w) => {
    return {
      id: w, label: t(`skin.sched.${w}`), icon: w === 'am' ? Sun : Moon, stepCount: previews[w].length,
      onAddStep: () => ss.openAdd(w),
      ...(w === 'pm' ? { week: { chips: weekChips, ghosts: pmGhosts, restLine: shownNight === 'C' ? t('skin.night.restLine') : undefined, caption: `${dowText(shownDate, i18n.language, 'long')} · ${shownNight === 'C' ? t('skin.night.rest') : t(`skin.tag.${shownNight}`)}` } } : {}),
      steps: previews[w].map((s): PlanStep => s.product
        ? { id: s.product.id, name: s.product.name, sub: [stepSub(s.product, t), ss.daysOf(w, s.product)].filter(Boolean).join(' \u00b7 '), clash: clashOf(s.product, ss.lists[w], [], t), onOpen: () => ss.open(w, s.product!.id), onRemove: () => ss.remove(w, s.product!.id) }
        : { id: `miss:${w}:${s.type}`, name: t(`skin.step.${s.type === 'cleanser' ? 'cleanse' : s.type === 'moisturiser' ? 'moisturise' : 'spf'}.name`), onAdd: () => ss.addNew(w, s.type), onOpen: () => ss.openBasic(w, s.type), onRemove: () => ss.removeBasicStep(w, s.type as 'cleanser' | 'moisturiser' | 'spf') }),
    };
  });
  const extraRows: RoutineRow[] = skin.extras.map((x) => { const d = skinDayRows(skin, skin.today, x.when, todayTicks[x.when].has(skin.today), t); return { id: x.id, name: x.name, sub: `${daysText(x.weekdays, i18n.language, t('routine.everyDay'))} \u00b7 ${t('routine.steps', { count: Math.max(1, x.ids.length) })}`, done: (skin.stepTicks[`${skin.today}:${x.when}`] ?? []).includes(`x:${x.id}`), onTick: () => void tapStep(x.when, skin.today, d.everyId, `x:${x.id}`, d.snap), onRemove: () => void removeExtra(x.id) }; });
  const ex = skin.extras.find((x) => x.id === openExtra) ?? null;
  // dragging inside the shown night: the drop row counts only the visible steps, so it is turned into a place in the whole list
  const rowsVis = { am: previews.am.map((s) => ({ id: s.product?.id })), pm: previews.pm.map((s) => ({ id: s.product?.id })) };
  const fullIndex = (w: 'am' | 'pm', toI: number, movedId: string): number => {
    const full = ss.lists[w].filter((p) => p.id !== movedId);
    const before = rowsVis[w].slice(0, toI).filter((r) => r.id && r.id !== movedId);
    const last = before[before.length - 1]?.id;
    return last ? full.findIndex((p) => p.id === last) + 1 : 0;
  };
  const dnd = useRowDrag((from, to) => { const fw = from.list as 'am' | 'pm', tw = to.list as 'am' | 'pm'; const id = rowsVis[fw][from.i]?.id; if (id) void moveStepTo(skin, ss.lists, id, fw, tw, fullIndex(tw, to.i, id)); }, { cross: true, lengthOf: (l) => previews[l as 'am' | 'pm'].length });
  return (
    <>
      <div className="rt-plan" data-testid="skin-plan-wrap">
      <SortableStack pageId="skincare.plan" className="rt-cols" testId="skin-plan" items={[
        { id: 'plan-ai', node: <PlanAiCard domain="skin" /> },
        ...groups.map((g) => ({ id: `routine-${g.id}`, node: <RoutineCard prefix="skin" group={g} dnd={dnd} /> })), // the routine cards are stack items too, so they pack with everything else (no hole under the shorter one)
        { id: 'level', node: <SkinLevelRow skin={skin} /> },
        { id: 'routines', node: <ExtrasCard prefix="skin" extras={extraRows} onOpenExtra={setOpenExtra} onAddRoutine={() => void addExtra().then((id) => { if (id) setOpenExtra(id); })} more={<SkinRoutineMore skin={skin} />} /> },
        { id: 'month', node: <MonthCard skin={skin} onDay={setDay} /> },
      ]} />
      </div>
      {ss.node}
      <ExtraSheet prefix="skin" x={ex ? { id: ex.id, name: ex.name, weekdays: ex.weekdays, when: ex.when, ids: ex.ids } : null} onClose={() => setOpenExtra(null)} shelf={skin.products.map((p) => ({ id: p.id, name: p.name }))} hasWhen
        onSave={(patch) => ex && void saveExtra(ex.id, patch)} onRemove={() => ex && void removeExtra(ex.id)}
        done={ex ? (skin.stepTicks[`${skin.today}:${ex.when}`] ?? []).includes(`x:${ex.id}`) : false}
        onDone={ex ? () => { const d = skinDayRows(skin, skin.today, ex.when, false, t); void tapStep(ex.when, skin.today, d.everyId.includes(`x:${ex.id}`) ? d.everyId : [...d.everyId, `x:${ex.id}`], `x:${ex.id}`, d.snap); } : undefined} />
      <DaySheet skin={skin} date={day} onClose={() => setDay(null)} />
    </>
  );
}

/** Products: the routine shelf, then the "Face masks" section (the old #/skincare/masks link lands here, scrolled to it). */
export function SkinProductsTab() {
  return <Tab>{(skin) => <ProductsBody skin={skin} />}</Tab>;
}
function ProductsBody({ skin }: { skin: Skin }) {
  const { search } = useLocation();
  const [selectedDay, setSelectedDay] = useSelectedSkinDay(skin.today);
  const shelf = useSkinShelf(skin);
  const masks = useMasksSection(skin, selectedDay, setSelectedDay);
  const toMasks = search.includes('masks');
  useEffect(() => { if (toMasks && !skin.loading) document.querySelector('[data-testid="skin-mask-shelf"]')?.scrollIntoView({ block: 'start' }); }, [toMasks, skin.loading]);
  // every card is movable; by default Face masks sits right of My shelf (second column on a wide screen, straight under it on a phone)
  return (
    <>
      <DaySwitcher day={selectedDay} today={skin.today} onChange={setSelectedDay} data-testid="skin-products-day" />
      <SortableStack pageId="skincare.products" className="rt-cols" testId="skin-products" pairFirst items={[
        { id: 'shelf', node: shelf.shelf },
        { id: 'masks', node: masks.shelf },
        { id: 'tobuy', node: shelf.buy },
        { id: 'suggest', node: shelf.after },
        ...(masks.history ? [{ id: 'maskhistory', node: masks.history }] : []),
      ]} />
      {shelf.sheets}{masks.sheets}
    </>
  );
}
export function SkinProgressTab() { return <Tab>{(skin) => <ProgressBody skin={skin} />}</Tab>; }
function ProgressBody({ skin }: { skin: Skin }) {
  const { t } = useTranslation();
  const [selectedDay, setSelectedDay] = useSelectedSkinDay(skin.today);
  return (
    <>
      <DaySwitcher day={selectedDay} today={skin.today} onChange={setSelectedDay} data-testid="skin-progress-day" />
      <SortableStack pageId="skincare.progress" className="rt-cols" testId="skin-progress" items={[
        { id: 'trend', node: <TrendCard prefix="skin" title={t('routine.progress.title')} series={recentFeels(skin.feels, skin.today, 30)} /> },
        { id: 'photos', node: <PhotosCard skin={skin} selectedDate={selectedDay} onDateChange={setSelectedDay} /> },
      ]} />
    </>
  );
}
export function SkinMassageTab() { return <Tab>{(skin) => <MassageBody skin={skin} />}</Tab>; }
function MassageBody({ skin }: { skin: Skin }) {
  const [selectedDay, setSelectedDay] = useSelectedSkinDay(skin.today);
  return (
    <>
      <DaySwitcher day={selectedDay} today={skin.today} onChange={setSelectedDay} data-testid="skin-massage-day" />
      <SortableStack pageId="skincare.massage" className="rt-cols" testId="skin-massage-tab" items={[
        { id: 'massage', node: <MassageCard skin={skin} date={selectedDay} /> },
        { id: 'guide', node: <MassageGuide skin={skin} date={selectedDay} /> },
      ]} />
    </>
  );
}
export function SkinNeedlingTab() { return <Tab>{(skin) => <NeedlingBody skin={skin} />}</Tab>; }
function NeedlingBody({ skin }: { skin: Skin }) {
  const [selectedDay, setSelectedDay] = useSelectedSkinDay(skin.today);
  return (
    <>
      <DaySwitcher day={selectedDay} today={skin.today} onChange={setSelectedDay} data-testid="skin-needling-day" />
      <SortableStack pageId="skincare.needling" className="rt-cols" testId="skin-needling-tab" items={[
        { id: 'needling', node: <MicroneedlingCard skin={skin} date={selectedDay} /> },
        { id: 'redness', node: <RednessCard skin={skin} today={selectedDay} /> },
        { id: 'sessions', node: <SessionsCard sessions={skin.treatments.filter((e) => e.kind === 'microneedling')} today={skin.today} selectedDate={selectedDay} last={skin.treatments.find((e) => e.kind === 'microneedling')} /> },
        { id: 'photos', node: <NeedlePhotos skin={skin} selectedDate={selectedDay} onDateChange={setSelectedDay} /> },
        { id: 'depths', node: <NeedleDepths depth={skin.treatments.find((e) => e.kind === 'microneedling')?.depth} /> },
        { id: 'guide', node: <NeedleGuide /> },
      ]} />
    </>
  );
}
