import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Card, SortableStack } from '../../components/ui';
import { useCalendarItems } from '../calendar/hooks.ts';
import { NextWorkoutCard } from './Hero.tsx';
import type { FitnessData } from './hooks.ts';
import { routineLabel } from './names.ts';
import { StepsCard } from './ActivityCard.tsx';
import { TipsCard } from './TipsCard.tsx';
import { RoutineEditor } from './RoutineEditor.tsx';
import { useFitPrefs } from './prefs.ts';
import { useWeekGoal } from './weekGoal.ts';
import './weekStrings.ts';
import './strings.ts';

/** Rest day: one calm card, and when the next workout is. */
function RestCard({ data, day }: { data: FitnessData; day?: string }) {
  const { t, i18n } = useTranslation();
  const { search } = useLocation();
  const n = data.next;
  const targetDay = day ?? data.today;
  const dayName = n && n.date !== targetDay ? new Date(`${n.date}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { weekday: 'long' }) : null;
  return (
    <Card className="ui-stack fit-card" data-testid="fit-rest">
      <h2 className="fit-title">{t('fit.plan.restDay')}</h2>
      {n && dayName && <p className="ui-muted fit-card__meta">{t('fit.plan.next', { day: dayName, name: routineLabel(n.routine.id, n.routine.name) })}</p>}
      <div className="fit-entry__actions"><Link className="ui-btn" to={{ pathname: '/fitness/plan', search }} data-testid="fit-rest-plan">{t('fit.pw.planOne')}</Link></div>
    </Card>
  );
}

/** One compact line, "2 of 4 this week", that opens Plan (where the week and the goal live). */
function WeekLine({ data }: { data: FitnessData }) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { goal, done } = useWeekGoal(data);
  return (
    <Card className="fit-next" data-testid="fit-week">
      <Link className="fit-next__btn" to={{ pathname: '/fitness/plan', search }} data-testid="fit-week-line">
        <b>{t(goal ? 'fit.pw.weekLine' : 'fit.pw.weekNone', { n: done, goal })}</b>
        <ChevronRight className="nav-icon" aria-hidden="true" />
      </Link>
    </Card>
  );
}

/** Placeholder while the first routines are being made (never "No routine yet" before the data is known). */
function SeedingCard() {
  return <Card className="ui-stack fit-card" data-testid="fit-seeding" aria-busy="true"><div className="fit-skel" aria-hidden="true" /></Card>;
}

/** Today tab: today's workout (name, exercises with ticks, Start) or a rest day, daily steps, Training and DNA, and a one-line This week count. Everything else lives in Plan, Routines and Progress. */
export function TodayTab({ data, day: dayProp }: { data: FitnessData; day?: string }) {
  const targetDay = dayProp ?? data.today;
  const { occurrences } = useCalendarItems({ from: targetDay, to: targetDay });
  const ids = new Set(data.routines.map((r) => r.id));
  const planned = [...new Set(occurrences.filter((o) => o.status !== 'skipped' && o.item.routineId && ids.has(o.item.routineId)).map((o) => o.item.routineId!))];
  const todays = planned.map((id) => data.routines.find((r) => r.id === id)!).filter(Boolean);
  const seeded = useFitPrefs((s) => s.seeded);
  const items = data.routines.length === 0 && !seeded
    ? [{ id: 'seeding', node: <SeedingCard /> }]
    : data.routines.length === 0
    ? [{ id: 'none', node: <NextWorkoutCard data={data} /> }]
    : todays.length
      ? todays.map((r) => ({ id: `w-${r.id}`, node: <RoutineEditor r={r} data={data} day={targetDay} compact /> }))
      : [{ id: 'rest', node: <RestCard data={data} day={targetDay} /> }];
  return <SortableStack pageId="fitness.today" className="fit-cols" testId="fit-today" items={[...items, { id: 'steps', node: <StepsCard day={targetDay} /> }, { id: 'tips', node: <TipsCard data={data} /> }, { id: 'week', node: <WeekLine data={data} /> }]} />;
}
