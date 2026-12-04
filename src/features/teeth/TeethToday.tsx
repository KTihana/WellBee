import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Button, Card, Chip, Disclosure, Segmented } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import type { Bleeding, GumChip, TeethSlot } from '../../lib/db/teeth-entities.ts';
import { BLEED_STEPS, GUM_CHIPS, SLOTS, brushDue, skippedOn, tickKey, tickedOn } from '../../lib/teeth.ts';
import { StepList, type TodayStep } from '../routine/TodayCard.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { brushDone, newOneToday, setBleeding, setGum, skipStep, tapStep } from './actions.ts';
import type { Teeth, TickRow } from './data.ts';
import { sinceOf, stepName, stepSub } from './rows.ts';
import { fullName } from '../products/draft.ts';
import { TimerSheet } from './Timer.tsx';
import { useTeethSteps } from './useTeethSteps.tsx';
import './strings.ts';
import './teeth.css';

/** Today's teeth as ONE card: Morning, After lunch and Evening as the shared step rows (tap = tick with the time, › edits, hold to reorder, swipe to remove). */
export function TeethToday({ teeth, date: dateProp }: { teeth: Teeth; date?: DateKey }) {
  const date = dateProp ?? teeth.today;
  const { t } = useTranslation();
  const hs = useTeethSteps(teeth, (slot, step) => ({ skipped: skippedOn(teeth.skips, date).has(tickKey(slot, step)), onToggle: () => void skipStep(date, slot, step, teeth.ticks, teeth.steps(slot)) }));
  const [timer, setTimer] = useState(false);
  const [more, setMore] = useState(false);
  const done = tickedOn(teeth.ticks, date);
  const skippedNow = skippedOn(teeth.skips, date);
  const dnd = useRowDrag(hs.drop, { cross: false, lengthOf: (l) => teeth.steps(l as TeethSlot).length });
  const dueBrushes = teeth.products.filter((p) => p.type === 'brush' && brushDue(sinceOf(p), teeth.today).status === 'due');
  const brushSlot: TeethSlot = new Date().getHours() < 12 ? 'am' : 'pm';
  return (
    <>
    <Card className="rt-today rt-o1 ui-stack" data-testid="teeth-today" data-card="teeth-today">
      <div className="rt-head"><div className="rt-head__text"><h2 className="rt-head__title">{t('teeth.today.title')}</h2></div></div>
      {dueBrushes.map((p) => (
        <div key={p.id} className="teeth-nudge" data-testid="teeth-nudge">
          <span className="teeth-nudge__text">{t('teeth.nudge', { name: fullName(p.name, p.info?.brand) })}</span>
          <Button size="sm" onClick={() => void newOneToday(p)} data-testid="teeth-nudge-new">{t('teeth.prod.newToday')}</Button>
        </div>
      ))}
      {SLOTS.map((slot) => {
        const steps = teeth.steps(slot);
        if (!steps.length) return null;
        const rows: TodayStep[] = steps.map((s) => ({ id: s, label: stepName(s, t), sub: stepSub(teeth, slot, s, t), onRemove: () => hs.remove(slot, s),
          below: more && BLEED_STEPS.includes(s) ? <BleedRow tick={teeth.ticks.find((k) => k.date === date && k.slot === slot && k.step === s)} /> : undefined }));
        const ticked = new Set(steps.filter((s) => done.has(tickKey(slot, s))));
        const skipped = new Set(steps.filter((s) => skippedNow.has(tickKey(slot, s))));
        return (
          <div key={slot} className="teeth-slot" data-testid={`teeth-slot-${slot}`}>
            <span className="rt-also__label">{t(`teeth.slot.${slot}`)}</span>
            <StepList prefix={`teeth-${slot}`} steps={rows} ticked={ticked} skipped={skipped} onToggle={(id) => void tapStep(date, slot, id as never, teeth.ticks, steps)} drag={{ list: slot, rowProps: dnd.rowProps, endProps: dnd.endProps }} />
          </div>
        );
      })}
      <Disclosure open={more} onToggle={() => setMore((v) => !v)} testId="teeth-bleed-more">{t('teeth.bleed.more')}</Disclosure>
      <div className="rt-foot">
        <button type="button" className="ui-link rt-link" onClick={() => setTimer(true)} data-testid="teeth-timer-open">{t('teeth.today.timer')}<ChevronRight className="nav-icon" aria-hidden="true" /></button>
      </div>
    </Card>
    <TimerSheet open={timer} onClose={() => setTimer(false)} onDone={(s) => void brushDone(date, brushSlot, teeth.ticks, teeth.steps(brushSlot), s)} />
    {hs.node}
    </>
  );
}

const ANSWERS: Bleeding[] = ['none', 'little', 'lot'];
/** "Bleeding?" under a brushing or interdental step: None / A little / A lot, one tap, optional (no answer = unknown). It is always there, muted and disabled until the step is ticked, so ticking never resizes the row and no hole is left. */
function BleedRow({ tick }: { tick?: TickRow }) {
  const { t } = useTranslation();
  return (
    <div className="teeth-bleed" data-on={tick ? true : undefined} role="group" aria-label={t('teeth.bleed.q')} data-testid="teeth-bleed">
      <span className="teeth-bleed__q">{t('teeth.bleed.q')}</span>
      <Segmented className="teeth-bleed__seg" label={t('teeth.bleed.q')} disabled={!tick} value={(tick?.bleeding ?? '') as Bleeding} onChange={(a) => { if (tick) void setBleeding(tick.id, tick.bleeding === a ? undefined : a); }}
        options={ANSWERS.map((a) => ({ value: a, label: t(`teeth.gum.${a}`), testId: 'teeth-bleed-answer' }))} />
    </div>
  );
}

/** The optional evening extras (swollen, tender, bad taste or breath, sensitive teeth). The bleeding itself is answered on the steps, so it is recorded once. */
export function GumCheckCard({ teeth, date: dateProp }: { teeth: Teeth; date?: DateKey }) {
  const { t } = useTranslation();
  const d = dateProp ?? teeth.today;
  const chips = teeth.chipsOf(d);
  const toggle = (c: GumChip) => void setGum(d, chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c]);
  return (
    <Card className="teeth-gum ui-stack" data-testid="teeth-gum" data-card="teeth-gum">
      <h2 className="ui-card__title">{t('teeth.gum.title')}</h2>
      <div className="rt-also">
        <span className="rt-also__label" id="teeth-gum-q">{t('teeth.gum.q')}</span>
        <div className="rt-also__chips" role="group" aria-labelledby="teeth-gum-q">
          {GUM_CHIPS.map((c) => <Chip key={c} active={chips.includes(c)} onClick={() => toggle(c)} data-testid="teeth-gum-chip" data-id={c}>{t(`teeth.gum.${c}`)}</Chip>)}
        </div>
      </div>
    </Card>
  );
}
