import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { Moon } from 'lucide-react';
import { logService } from '../../lib/log';
import { Segmented } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { findClashes } from '../../lib/skin/clash.ts';
import { routineMinutes, stepProducts, type When } from '../../lib/skin/routine.ts';
import { pausedThrough } from '../../lib/skin/treatments.ts';
import { AlsoRow } from '../routine/AlsoRow.tsx';
import { TodayCard } from '../routine/TodayCard.tsx';
import { useNow } from '../today/useNow';
import { routineTo, saveRoutine, skipStep, tapStep } from './actions.ts';
import { effective, insertByRank } from '../../lib/skin/suggest.ts';
import { StepProductPicker } from '../routine/StepProductPicker.tsx';
import { ClashLines } from './ClashLines.tsx';
import { RoutineWhy } from './RoutineWhy.tsx';
import { useTicks, type Skin } from './hooks.ts';
import { skinDayRows } from './dayRows.tsx';
import { useSkinSteps } from './useSkinSteps.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { SkinReady, SkinTypeQuestion } from './SkinReady.tsx';
import { sparesOf, swapIn } from '../../lib/routine/spares.ts';
import { SparesRow } from '../routine/SparesRow.tsx';
import { eligible } from '../../lib/skin/suggest.ts';
import { skippedSpfUv, spfNudge } from '../../lib/skin/spf.ts';
import { summarise } from '../../lib/uv.ts';
import { useUv, useUvSync } from './uvStore.ts';
import { useDateText } from './TreatmentsCard.tsx';
import './strings.ts';

/** The Morning | Evening switch (auto-selected by the time of day) and today's routine as the shared today card: tick in place, a › on each step (edit it, hold and drag to reorder), + Add step, Guide me, Lazy. */
export function SkinToday({ skin, date }: { skin: Skin; date?: DateKey }) {
  if (!skin.loading && (!date || date === skin.today) && !skin.products.some((p) => !p.area)) return <SkinReady skin={skin} />; // an empty shelf: add what she has; the routine card takes over by itself with the first product
  return <SkinRoutine skin={skin} date={date} />;
}

function SkinRoutine({ skin, date: dateProp }: { skin: Skin; date?: DateKey }) {
  const date = dateProp ?? skin.today;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const auto: When = useNow().getHours() >= 15 ? 'pm' : 'am';
  const [w, setW] = useState<When>(auto);
  const ticks = useTicks(date, date);
  const [pick, setPick] = useState<string | null>(null);
  const { plan, steps, rows, all, also, everyId, ticked, skipped, snap } = skinDayRows(skin, date, w, ticks[w].has(date), t, setPick);
  const ss = useSkinSteps(skin, (sw, id) => (sw === w ? { skipped: skipped.has(id), onToggle: () => void skipStep(w, date, everyId, id, snap) } : undefined), date);
  useUvSync();
  const uv = useUv((s) => s.data), uvOn = useUv((s) => s.on), nowD = useNow();
  // UV 3+ today and the morning's highest SPF (layers are not added up) is under 30: one calm line (NHS: SPF 30 or higher)
  const nudge = w === 'am' && !!uv && uvOn && spfNudge(summarise(uv.f, nowD)?.peak ?? 0, steps.flatMap((s) => (s.product ? [s.product] : [])));
  const rowIds = rows.map((r) => r.id);
  const { rowProps, endProps } = useRowDrag(ss.reorderToday(w, rowIds), { cross: false, lengthOf: () => rows.length });
  const BASIC_OF: Record<string, 'cleanser' | 'moisturiser' | 'spf'> = { cleanse: 'cleanser', moisturise: 'moisturiser', spf: 'spf' };
  const uvSkip = w === 'am' && uvOn && uv ? summarise(uv.f, nowD)?.peak : undefined;
  const spfLine = (id: string) => { const n = skippedSpfUv(skipped.has(id), uvSkip); return n == null ? undefined : <span className="rt-step__sub rt-step__uvnote" data-testid="skin-spf-skipped-uv">{t('uv.skippedSpf', { n })}</span>; };
  const stepRows = rows.map((r0) => { const r = steps.some((s) => s.key === 'spf' && (s.product?.id ?? s.key) === r0.id) ? { ...r0, below: spfLine(r0.id) } : r0; return (ss.lists[w].some((p) => p.id === r.id) ? { ...r, onOpen: () => ss.open(w, r.id), onRemove: () => ss.remove(w, r.id) } : r.onPick && BASIC_OF[r.id] ? { ...r, onOpen: () => ss.openBasic(w, BASIC_OF[r.id]), onRemove: () => ss.removeBasicStep(w, BASIC_OF[r.id]) } : r); });
  const list = effective(skin.routineProducts, w, skin.saved[w], skin.ranOut);
  const spares = sparesOf(skin.routineProducts, list, (p) => eligible(p, w)).map((sp) => ({ id: sp.product.id, label: sp.product.name, onSwap: () => void saveRoutine(w, swapIn(list, sp, insertByRank), skin.saved[w], skin.products) }));
  const clashes = [...findClashes(stepProducts(skin.steps('pm', false, plan.night, date)), skin.pregnancy, true), ...skin.clashes.filter((c) => c.id.startsWith('preg'))]
    .filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i);
  const dateText = useDateText();
  const recoveryEnd = skin.treatments.reduce<DateKey | null>((best, tr) => {
    const end = pausedThrough(tr);
    if (!end || date < tr.date || date > end) return best;
    return !best || end > best ? end : best;
  }, null);
  const note = !recoveryEnd && w === 'pm' ? (plan.reason === 'period' ? t('skin.hero.gentle') : plan.reason === 'treatment' ? t('skin.hero.settling') : null) : null;
  return (
    <>
      <Segmented<When> label={t('skin.routines.title')} value={w} onChange={setW} testId="skin-when" className="rt-o0"
        options={(['am', 'pm'] as const).map((k) => ({ value: k, label: t(`skin.sched.${k}`), testId: `skin-when-${k}` }))} />
      {recoveryEnd && (
        <div className="skin-treat__rec skin-today__rec" role="status" data-testid="skin-today-recovery">
          <Moon className="skin-treat__rec-ic" aria-hidden="true" />
          <div className="skin-treat__rec-body">
            <span className="skin-treat__rec-k">{t('skin.treat.recovery')}</span>
            <span className="skin-treat__rec-v">{t('skin.hero.settlingUntil', { date: dateText(recoveryEnd) })}</span>
          </div>
        </div>
      )}
      <TodayCard prefix="skin" title={t('routine.today')} sub={t('routine.minutes', { n: routineMinutes(steps) })} steps={stepRows} ticked={ticked} skipped={skipped} drag={{ list: w, rowProps, endProps }} onAddStep={() => ss.openAdd(w)}
        onToggle={(id) => void tapStep(w, date, everyId, id, snap)}
        onGuide={() => navigate(routineTo(w, false, search, date !== skin.today ? date : undefined))} onLazy={() => navigate(routineTo(w, true, search, date !== skin.today ? date : undefined))}>
        <SparesRow prefix="skin" items={spares} />
        <SkinTypeQuestion />
        <AlsoRow prefix="skin" items={also} ticked={ticked} onToggle={(id) => void tapStep(w, date, everyId, id, snap)} />
        {note && <p className="ui-muted rt-note">{note}</p>}
        {nudge && <p className="ui-muted rt-note" data-testid="skin-spf-nudge">{t('skin.spf.high')}</p>}
        {w === 'pm' && <ClashLines clashes={clashes} />}
        <RoutineWhy products={steps.flatMap((s) => (s.product && !s.addon && s.key !== 'buffer' ? [s.product] : []))} when={w} />
      </TodayCard>
      {pick && <StepProductPicker kind="skin" type={pick} title={t('routine.pick.title', { type: t(`skin.type.${pick}`) })} open onClose={() => setPick(null)}
        options={(skin.allProducts ?? skin.products).slice().sort((a, b) => (a.type === pick ? -1 : b.type === pick ? 1 : 0)).map((p) => ({ id: p.id, name: p.name }))}
        onPick={async (id) => {
          const all = skin.allProducts ?? skin.products;
          const p = all.find((x) => x.id === id); if (!p) return;
          const onShelf = skin.products.some((x) => x.id === p.id);
          const otherWhen: When = w === 'am' ? 'pm' : 'am';
          const inOther = list.some((x) => x.id === p.id) || p.use === otherWhen || p.use === 'both';
          const nextUse: When | 'both' = inOther ? 'both' : w;
          if (!onShelf) {
            await logService('skinShelf').create({ id: p.id, name: p.name, type: p.type ?? 'other', use: nextUse, area: p.area, info: p.info });
          } else if (!eligible(p, w) || (nextUse === 'both' && p.use !== 'both')) {
            await logService('skinShelf').update(p.id, { use: nextUse });
          }
          const updatedUse = !eligible(p, w) ? nextUse : (p.use ?? w);
          const updatedP = { ...p, use: updatedUse };
          const updatedAll = all.map((x) => (x.id === p.id ? updatedP : x));
          if (!onShelf) updatedAll.push(updatedP);
          await saveRoutine(w, insertByRank(effective(skin.routineProducts, w, skin.saved[w], skin.ranOut).filter((x) => x.id !== updatedP.id), updatedP), skin.saved[w], updatedAll);
          setPick(null);
        }} />}
      {ss.node}
    </>
  );
}
