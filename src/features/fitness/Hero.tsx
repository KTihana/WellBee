import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { Play, Plus } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { addDays } from '../../lib/recurrence.ts';
import { liveHref } from '../live/StartButton.tsx';
import { useHasDraft } from '../live/session.ts';
import { itemForToday } from './actions.ts';
import { routineCounts, type FitnessData } from './hooks.ts';
import './strings.ts';
import { routineLabel } from './names.ts';

/** Start one routine today: the scheduled occurrence when there is one for today, else a one-off, then the live workout. */
export function useStartRoutine() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return async (routine: Parameters<typeof itemForToday>[0], today: string, scheduled?: { itemId: string; date: string }) => {
    const itemId = scheduled && scheduled.date === today ? scheduled.itemId : await itemForToday(routine, today);
    if (itemId) navigate({ pathname: liveHref(itemId, today), search });
  };
}

/** "Next workout": the pink hero. Routine, when, what is in it, this week's totals and one black Start. */
export function NextWorkoutCard({ data }: { data: FitnessData }) {
  const { t, i18n } = useTranslation();
  const { search } = useLocation();
  const start = useStartRoutine();
  const n = data.next;
  const draft = useHasDraft(n?.itemId ?? '', n?.date ?? '');
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const week = t('fit.hero.week', { count: data.week.count, min: data.week.minutes });
  if (!n) {
    return (
      <Card variant="fitness" className="fit-hero" data-testid="fit-hero">
        <span className="fit-hero__eyebrow">{t('fit.hero.eyebrow')}</span>
        <h2 className="fit-hero__name">{t('fit.hero.none')}</h2>
        <div className="fit-hero__foot">
          <Link className="ui-btn ui-btn--primary" to={{ pathname: '/fitness/routine/new', search }}><Plus className="nav-icon" aria-hidden="true" />{t('fit.newRoutine')}</Link></div>
      </Card>
    );
  }
  const c = routineCounts(n.routine);
  const dayLabel = n.date === data.today ? t('fit.hero.today') : n.date === addDays(data.today, 1) ? t('fit.hero.tomorrow') : new Date(`${n.date}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' });
  const what = n.routine.kind === 'workout' ? t('fit.hero.what', { ex: t('fit.count.ex', { count: c.exercises }), sets: t('fit.count.sets', { count: c.sets }) }) : t('fit.hero.minutes', { min: c.minutes });
  const scheduled = n.itemId ? { itemId: n.itemId, date: n.date } : undefined;
  return (
    <Card variant="fitness" className="fit-hero" data-testid="fit-hero">
      <span className="fit-hero__eyebrow">{t('fit.hero.eyebrow')}</span>
      <h2 className="fit-hero__name" data-testid="fit-hero-name">{routineLabel(n.routine.id, n.routine.name)}</h2>
      <p className="fit-hero__meta">{[dayLabel, n.time].filter(Boolean).join(', ')} · {what}</p>
      <div className="fit-hero__foot">
        <span className="fit-hero__week" data-testid="fit-hero-week">{week}</span>
        <Button variant="primary" onClick={() => void start(n.routine, data.today, scheduled)} data-testid="fit-start"><Play className="nav-icon" aria-hidden="true" />{t(draft ? 'live.continue' : 'fit.start')}</Button>
      </div>
    </Card>
  );
}
