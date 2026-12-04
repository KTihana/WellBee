import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Disclosure } from '../../components/ui';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { keptToday } from '../today/phasePlan.ts';
import { useCycle } from '../cycle/store.ts';
import { dnaFitness } from '../../lib/fitness/dna.ts';
import { exerciseByName, type Exercise } from '../../lib/fitness/library.ts';
import { phaseAdjustments } from '../../lib/phase-plan.ts';
import { recentSessions, repRangeFor, suggest, worthShowing, type Equipment, type Meta, type Suggestion } from '../../lib/fitness/progress.ts';
import { liftText, trimNum, type LiveExercise } from '../../lib/live.ts';
import type { Session } from './session.ts';
import './coachStrings.ts';

const equipmentOf = (x: Exercise): Equipment => (x.equipment.includes('barbell') ? 'barbell' : x.equipment.includes('machines') ? 'machine' : x.equipment.some((q) => q === 'dumbbells' || q === 'kettlebell') ? 'dumbbell' : 'bodyweight');
const isLower = (x: Exercise): boolean => x.pattern === 'squat' || x.pattern === 'hinge' || x.pattern === 'lunge' || x.muscles.some((m) => m === 'quads' || m === 'glutes' || m === 'hamstrings' || m === 'calves');

/** The suggestion for one exercise today, or null (nothing to say, a set already ticked, or the sets already match it). Never changes anything itself. */
export function useCoach(s: Session, e: LiveExercise): Suggestion | null {
  const profile = useDnaTargetProfile();
  const { loaded, model, paused, days } = useCycle();
  const dnaRange = useMemo(() => { const r = dnaFitness(profile)?.repRange; return r ? ([r.min, r.max] as [number, number]) : undefined; }, [profile]);
  const lib = useMemo(() => exerciseByName(e.name), [e.name]);
  const meta = useMemo<Meta>(() => ({ ...(lib ? { equipment: equipmentOf(lib), lower: isLower(lib) } : {}), repRange: repRangeFor({ dna: dnaRange, planned: e.plannedReps, library: lib?.unit === 'reps' ? lib.reps : undefined }) }), [lib, dnaRange, e.plannedReps]);
  const lighterDay = useMemo(() => loaded && phaseAdjustments({ model, today: s.date, paused, items: [{ id: s.itemId, type: 'workout', done: false }], flowToday: days.find((d) => d.date === s.date)?.flow }).some((a) => a.kind === 'lighter' && !keptToday().includes(a.key)), [loaded, model, paused, days, s.date, s.itemId]);
  const sessions = useMemo(() => recentSessions(s.history, e.name, s.date), [s.history, e.name, s.date]);
  const sug = useMemo(() => suggest({ sessions, name: e.name, meta, lighterDay }), [sessions, e.name, meta, lighterDay]);
  if (lib && (lib.kind !== 'strength' || lib.unit !== 'reps')) return null; // seconds, minutes and cardio are not rep progressions
  if (!worthShowing(sug) || e.sets.some((x) => x.done)) return null;
  if (e.sets.every((x) => x.reps === sug.reps && (x.weightKg ?? 0) === (sug.weightKg ?? 0))) return null;
  return sug;
}

/** One quiet line: "Try 22.5 kg × 8–10 · Why?" and a one-tap "Use". */
export function CoachLine({ sug, name, onUse }: { sug: Suggestion; name: string; onUse: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const kg = sug.weightKg;
  const text = kg ? (sug.kind === 'add' || sug.kind === 'deload' || sug.kind === 'below') && sug.reps === sug.repsLo
    ? t('live.coach.tryLoad', { kg: trimNum(kg), lo: sug.repsLo, hi: sug.repsHi })
    : t('live.coach.tryKg', { kg: trimNum(kg), reps: sug.reps })
    : t('live.coach.tryReps', { reps: sug.reps });
  return (
    <div className="live-coach" data-testid="live-coach">
      <div className="live-coach__row">
        <span className="live-coach__text" data-testid="live-coach-text">{sug.kind === 'add' ? t('live.coach.ready', { text }) : text}</span>
        <span className="live-coach__dot" aria-hidden="true">·</span>
        <Disclosure open={open} onToggle={() => setOpen(!open)} testId="live-coach-why">{t('cycle.why')}</Disclosure>
        <Button size="sm" className="live-coach__use" onClick={onUse} aria-label={t('live.coach.useAria', { name })} data-testid="live-coach-use">{t('live.coach.use')}</Button>
      </div>
      {open && (
        <div className="live-coach__why" data-testid="live-coach-why-text">
          <p>{t(`live.coach.why.${sug.reason}`, { lo: sug.repsLo, hi: sug.repsHi, from: liftText(sug.from, t('live.kg')) })}</p>
          {sug.evidence && <EvidenceBadge level={sug.evidence.level} />}
        </div>
      )}
    </div>
  );
}
