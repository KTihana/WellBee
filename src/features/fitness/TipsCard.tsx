import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/ui';
import type { Routine } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { dnaFitness } from '../../lib/fitness/dna.ts';
import { exerciseById, exerciseName } from '../../lib/fitness/library.ts';
import { DEFAULT_REST_SEC } from '../../lib/live.ts';
import { AddToCalendarButton, createRoutine, updateRoutine } from '../calendar';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import i18n from '../../i18n';
import { chipText, tipsFor, type Tip } from './dnaTips.ts';
import { TipWhy } from './TipWhy.tsx';
import type { FitnessData } from './hooks.ts';
import { suggestDays } from './ScheduleSheet.tsx';
import { weekdayNumbers } from './busy.ts';
import { WALK_MIN } from '../../lib/fitness/starter.ts';
import './strings.ts';
import { routineLabel } from './names.ts';

export const useFitDna = () => { const p = useDnaTargetProfile(); return useMemo(() => dnaFitness(p), [p]); };

const hasStep = (r: Routine, id: string) => r.steps.some((s) => s.exerciseRef === id);

/** The incline-walk routine of the joint-care tip (made on demand; the AddToCalendarButton puts it on the calendar and takes it off again). */
async function createWalk(data: FitnessData): Promise<Routine | undefined> {
  const e = exerciseById('incline-walk')!;
  const days = suggestDays(weekdayNumbers(data.onCalendar), 2);
  return createRoutine({ kind: 'custom', name: i18n.t('fit.names.incline'), steps: [{ id: newId(), title: exerciseName(e, i18n.language), exerciseRef: e.id, durationSec: WALK_MIN * 60 }], defaultTime: '17:30', defaultDurationMin: WALK_MIN, defaultRepeat: { kind: 'weekdays', days }, source: 'wellbee' });
}

/** Add a tip to the plan: ACTN3 = a hip thrust in your first workout routine at the DNA rep range. One Undo-able toast each. */
async function addTip(tip: Tip, data: FitnessData): Promise<void> {
  const t = i18n.t.bind(i18n);
  if (tip.id === 'rep') {
    const e = exerciseById('hip-thrust')!; const r = data.routines.find((x) => x.kind === 'workout');
    const step = { id: newId(), title: exerciseName(e, i18n.language), exerciseRef: e.id, sets: 4, reps: Math.round(((tip.min ?? 8) + (tip.max ?? 12)) / 2), restSec: e.restSec || DEFAULT_REST_SEC };
    if (r) await updateRoutine(r, { steps: [...r.steps, step], edited: true }, data.onCalendar.get(r.id));
    else await createRoutine({ kind: 'workout', name: t('fit.names.leg'), steps: [step], defaultTime: '17:30', defaultRepeat: { kind: 'none' }, source: 'wellbee' });
  }
}

/** "Training and your DNA": a gene chip, one short tip and an Add that puts it into a routine. Hidden without DNA. */
export function TipsCard({ data }: { data: FitnessData }) {
  const { t } = useTranslation();
  const dna = useFitDna();
  const tips = tipsFor(dna);
  if (!tips.length) return null;
  const done = (tip: Tip) => (tip.id === 'rep' ? data.routines.some((r) => hasStep(r, 'hip-thrust')) : tip.id === 'joint' ? data.routines.some((r) => hasStep(r, 'incline-walk')) : false);
  return (
    <Card className="ui-stack fit-card" data-testid="fit-tips">
      <h2 className="fit-title">{t('fit.tips.title')}</h2>
      <ul className="fit-tips">
        {tips.map((tip) => {
          const added = done(tip);
          return (
            <li key={tip.id} className="fit-tip" data-testid="fit-tip">
              <span className="ui-chip fit-tip__gene">{chipText(tip.marker)}</span>
              <span className="fit-tip__text">{t(`fit.tips.${tip.id}`, { min: tip.min, max: tip.max })}</span>
              {tip.id === 'joint' && <AddToCalendarButton routine={data.routines.find((r) => hasStep(r, 'incline-walk'))} create={() => createWalk(data)} draft={{ defaultTime: '17:30', defaultRepeat: { kind: 'weekdays', days: suggestDays(weekdayNumbers(data.onCalendar), 2) } }} testId="fit-tip-atc" />}
              {tip.addable && tip.id !== 'joint' && <Button variant="add" size="sm" className="fit-tip__add" disabled={added} onClick={() => void addTip(tip, data)} data-testid="fit-tip-add">{added ? t('fit.tips.added') : t('common.add')}</Button>}
              <TipWhy tip={tip} lean={dna?.emphasis?.kind} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
