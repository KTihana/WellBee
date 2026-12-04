import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { Button, SeeLink } from '../../components/ui';
import type { DateKey, Routine } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { skippedOn, tickedOn, tickKey } from '../../lib/teeth.ts';
import { useHair, useTicks as useHairTicks } from '../haircare/hooks.ts';
import { hairDayRows } from '../haircare/dayRows.ts';
import { tapStep as hairTap } from '../haircare/actions.ts';
import { DaySheet as SkinDaySheet } from '../skincare/DaySheet.tsx';
import { skinDayRows } from '../skincare/dayRows.tsx';
import { tapStep as skinTap } from '../skincare/actions.ts';
import { useSkin, useTicks as useSkinTicks } from '../skincare/hooks.ts';
import { useTeeth } from '../teeth/data.ts';
import { tapStep as teethTap } from '../teeth/actions.ts';
import { stepName, stepSub } from '../teeth/rows.ts';
import { ExerciseRows } from '../fitness/ExerciseRows.tsx';
import { dayStatus, rowsOf } from '../fitness/exerciseRows.ts';
import { tickExercise } from '../fitness/actions.ts';
import { StepList, type TodayStep } from '../routine/TodayCard.tsx';
import { dowText } from '../routine/dates.ts';
import { sectionPath, type RoutineTarget } from './routineTarget.ts';
import { dayKey } from '../water/water.ts';
import '../routine/strings.ts';
import '../routine/useStrings.ts';
import '../skincare/strings.ts';
import '../skincare/dayStrings.ts';
import '../skincare/nightStrings.ts';
import '../skincare/layerStrings.ts';
import '../skincare/maskStrings.ts';
import '../haircare/strings.ts';
import '../teeth/strings.ts';
import '../fitness/strings.ts';
import './routineStrings.ts';

type Sub = RoutineTarget;
const SECTION_KEY = { skin: 'skin', hair: 'hair', teeth: 'teeth', fitness: 'fitness' } as const;

/**
 * The steps of a routine on ONE date, opened from the Calendar: the same step rows, round ticks and tick actions as the section's own Today / day sheet
 * (ticking here writes exactly what ticking there writes). Past days can be ticked afterwards; future days are shown, not ticked.
 */
export function RoutineDay({ target, date, routine, onClose, inline }: { target: Sub; date: DateKey; routine?: Routine; onClose: () => void; inline?: boolean }) {
  const { t } = useTranslation();
  const future = date > dayKey();
  let body: ReactNode = null;
  if (target.kind === 'skin') body = <SkinBody when={target.when} date={date} future={future} inline={inline} />;
  else if (target.kind === 'hair') body = <HairBody date={date} future={future} />;
  else if (target.kind === 'teeth') body = <TeethBody slot={target.slot} date={date} future={future} />;
  else if (target.kind === 'fitness' && routine) body = <FitnessBody routine={routine} date={date} future={future} />;
  else if (routine) body = <StepsBody routine={routine} future={future} />;
  return (
    <section className={`cal-routine${inline ? ' cal-routine--inline' : ''}`} data-testid="cal-routine" data-kind={target.kind} data-date={date}>
      {body}
      {target.kind !== 'steps' && (
        <div className={`rt-foot${inline ? ' rt-foot--inline' : ''}`}>
          <SeeLink to={sectionPath(target, date)} className="rt-link" onClick={onClose} data-testid="cal-routine-open">{t(`calendar.routine.open.${SECTION_KEY[target.kind]}`)}</SeeLink>
        </div>
      )}
    </section>
  );
}

function StepsBody({ routine, future }: { routine: Routine; future: boolean }) {
  const rows: TodayStep[] = (routine.steps ?? []).map((s) => ({ id: s.id, label: s.title, sub: s.durationMin ? `${s.durationMin} min` : undefined }));
  return <StepList prefix="cal-routine" steps={rows} ticked={new Set()} skipped={new Set()} readOnly={future} onToggle={() => {}} />;
}

function SkinBody({ when, date, future, inline }: { when: 'am' | 'pm'; date: DateKey; future: boolean; inline?: boolean }) {
  const { t, i18n } = useTranslation();
  const skin = useSkin();
  const ticks = useSkinTicks(date, date);
  const [editing, setEditing] = useState<DateKey | null>(null);
  if (skin.loading) return null;
  const d = skinDayRows(skin, date, when, ticks[when].has(date), t);
  const masks = when === 'pm' ? [...new Set(skin.maskUses.filter((u) => u.date === date).map((u) => skin.masks.find((m) => m.id === u.productId)?.name).filter(Boolean))] : []; // a mask used that evening: a quiet line, not a step
  const night = d.plan.night;
  const caption = when === 'pm' ? `${dowText(date, i18n.language, 'long')} · ${t(night === 'C' ? 'skin.night.rest' : `skin.tag.${night}`)}` : null;
  return (
    <>
      {caption && <span className="ui-muted cal-routine__caption" data-testid="cal-routine-night" data-night={night}>{caption}</span>}
      <StepList prefix="cal-routine" steps={d.rows} ticked={d.ticked} skipped={d.skipped} readOnly={future} onToggle={(id) => void skinTap(when, date, d.everyId, id, d.snap)} />
      {masks.length > 0 && <span className="ui-muted cal-routine__caption" data-testid="cal-routine-mask">{t('skin.mask.onCal', { names: masks.join(', ') })}</span>}
      {!inline && (
        <div className="cal-routine__actions">
          <Button size="sm" onClick={() => setEditing(date)} data-testid="cal-routine-edit"><Pencil className="nav-icon" aria-hidden="true" />{t('calendar.routine.editDay')}</Button>
        </div>
      )}
      <SkinDaySheet skin={skin} date={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function HairBody({ date, future }: { date: DateKey; future: boolean }) {
  const { t } = useTranslation();
  const hair = useHair();
  const done = useHairTicks(date, date).has(date);
  if (hair.loading) return null;
  const d = hairDayRows(hair, date, done, t);
  return <StepList prefix="cal-routine" steps={d.rows} ticked={d.ticked} skipped={d.skipped} readOnly={future} onToggle={(id) => void hairTap(date, d.everyId, id, d.snap)} />;
}

function TeethBody({ slot, date, future }: { slot: 'am' | 'mid' | 'pm'; date: DateKey; future: boolean }) {
  const { t } = useTranslation();
  const teeth = useTeeth();
  if (teeth.loading) return null;
  const steps = teeth.steps(slot);
  const rows: TodayStep[] = steps.map((s) => ({ id: s, label: stepName(s, t), sub: stepSub(teeth, slot, s, t) }));
  const done = tickedOn(teeth.ticks, date);
  const ticked = new Set(steps.filter((s) => done.has(tickKey(slot, s))));
  const left = skippedOn(teeth.skips, date);
  const skipped = new Set(steps.filter((s) => left.has(tickKey(slot, s))));
  return <StepList prefix="cal-routine" steps={rows} ticked={ticked} skipped={skipped} readOnly={future} onToggle={(id) => void teethTap(date, slot, id as never, teeth.ticks, steps)} />;
}

function FitnessBody({ routine, date, future }: { routine: Routine; date: DateKey; future: boolean }) {
  const workouts = useLog('workouts').items;
  const rows = rowsOf(routine);
  const status = dayStatus(rows, workouts, routine.id, date);
  return (
    <ExerciseRows rows={rows} plain onPatch={() => undefined} onRemove={() => undefined} lastOf={() => undefined} status={status}
      onTick={future ? undefined : (row, on) => void tickExercise(routine, row, date, on, workouts)} />
  );
}
