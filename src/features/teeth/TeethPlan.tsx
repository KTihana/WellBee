import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Moon, Sun, Utensils } from 'lucide-react';
import { SortableStack } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import type { TeethSlot, TeethStep } from '../../lib/db/teeth-entities.ts';
import { addDays } from '../../lib/recurrence.ts';
import { SLOTS, adherence, skippedOn, slotDone, tickKey, tickedOn } from '../../lib/teeth.ts';
import { dowText } from '../routine/dates.ts';
import { RoutineCard, type PlanGroup } from '../routine/StepsCard.tsx';
import { PlanAiCard } from '../routine/PlanAiCard.tsx';
import { StepList, type TodayStep } from '../routine/TodayCard.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { WeekStrip, type StripDay } from '../routine/WeekStrip.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { CloseButton } from '../../components/ui';
import { tapStep } from './actions.ts';
import type { Teeth } from './data.ts';
import { stepName, stepSub } from './rows.ts';
import { useTeethSteps } from './useTeethSteps.tsx';
import './strings.ts';
import './teeth.css';

const ICON = { am: Sun, mid: Utensils, pm: Moon } as const;

/** Plan: the three routines as cards (add, edit, reorder, remove) and the last 7 days. A day opens as a sheet where missed ticks can be added afterwards. */
export function TeethPlan({ teeth }: { teeth: Teeth }) {
  const { t, i18n } = useTranslation();
  const hs = useTeethSteps(teeth);
  const [day, setDay] = useState<DateKey | null>(null);
  const dnd = useRowDrag(hs.drop, { cross: false, lengthOf: (l) => teeth.steps(l as TeethSlot).length });
  const groups: PlanGroup[] = SLOTS.map((slot) => ({
    id: slot, label: t(`teeth.slot.${slot}`), icon: ICON[slot], stepCount: teeth.steps(slot).length, onAddStep: () => hs.openAdd(slot),
    steps: teeth.steps(slot).map((s) => ({ id: s, name: stepName(s, t), sub: stepSub(teeth, slot, s, t), onOpen: () => hs.open(slot, s), onRemove: () => hs.remove(slot, s) })),
  }));
  const week: StripDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(teeth.today, i - 6), a = adherence(teeth.ticks, date, date), done = tickedOn(teeth.ticks, date), left = skippedOn(teeth.skips, date);
    const full = (['am', 'pm'] as const).every((sl) => slotDone(teeth.steps(sl), done, sl, left));
    const worst = teeth.ticks.filter((k) => k.date === date).reduce<'' | 'little' | 'lot'>((w, k) => (k.bleeding === 'lot' ? 'lot' : k.bleeding === 'little' && w !== 'lot' ? 'little' : w), '');
    // only what differs: a missed morning or evening (past days), bleeding. A complete day is just the tick and a quiet "Done".
    const parts = [
      ...(date < teeth.today && a.brush > 0 ? (['am', 'pm'] as const).filter((sl) => teeth.steps(sl).length && !slotDone(teeth.steps(sl), done, sl, left)).map((sl) => t('teeth.plan.missed', { slot: t(`teeth.slot.${sl}`) })) : []),
      ...(worst ? [t('teeth.plan.bleeding', { how: t(`teeth.gum.${worst}`).toLowerCase() })] : []),
    ];
    const line = parts.length ? parts.join(' · ') : full ? t('teeth.plan.done') : a.brush === 0 ? t('teeth.plan.none') : '';
    return { date, line, basic: true, done: full, today: date === teeth.today };
  });
  void i18n;
  return (
    <>
      <SortableStack pageId="teeth.plan" className="rt-cols" testId="teeth-plan" items={[
        { id: 'plan-ai', node: <PlanAiCard domain="teeth" /> },
        ...groups.map((g) => ({ id: `routine-${g.id}`, node: <RoutineCard prefix="teeth" group={g} dnd={dnd} /> })),
        { id: 'week', node: <WeekStrip prefix="teeth" plain title={t('teeth.plan.week')} days={week} onDay={setDay} /> },
      ]} />
      {hs.node}
      <Sheet open={!!day} onClose={() => setDay(null)} labelledBy="teeth-day-title">{day && <DayBody teeth={teeth} date={day} onClose={() => setDay(null)} />}</Sheet>
    </>
  );
}

function DayBody({ teeth, date, onClose }: { teeth: Teeth; date: DateKey; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const title = `${dowText(date, i18n.language, 'long')} ${new Date(`${date}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long' })}`;
  const done = tickedOn(teeth.ticks, date);
  const left = skippedOn(teeth.skips, date);
  const timeOf = (slot: TeethSlot, step: TeethStep) => {
    const k = teeth.ticks.find((x) => x.date === date && x.slot === slot && x.step === step);
    return k && date === teeth.today ? new Date(k.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hour12: false }) : undefined;
  };
  return (
    <div className="sheet__body" data-testid="teeth-day-sheet">
      <div className="sheet__head">
        <h2 id="teeth-day-title" className="ui-card__title">{title}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {SLOTS.map((slot) => {
        const steps = teeth.steps(slot);
        if (!steps.length) return null;
        const rows: TodayStep[] = steps.map((s) => ({ id: s, label: stepName(s, t), sub: timeOf(slot, s) ?? stepSub(teeth, slot, s, t) }));
        return (
          <div key={slot} className="teeth-slot">
            <span className="rt-also__label">{t(`teeth.slot.${slot}`)}</span>
            <StepList prefix={`teeth-day-${slot}`} steps={rows} ticked={new Set(steps.filter((s) => done.has(tickKey(slot, s))))} skipped={new Set(steps.filter((s) => left.has(tickKey(slot, s))))} onToggle={(id) => void tapStep(date, slot, id as TeethStep, teeth.ticks, steps)} />
          </div>
        );
      })}
    </div>
  );
}
