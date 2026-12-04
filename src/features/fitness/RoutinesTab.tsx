import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Plus } from 'lucide-react';
import { SortableStack } from '../../components/ui';
import { splitRoutines, type FitnessData } from './hooks.ts';
import { RoutineEditor } from './RoutineEditor.tsx';
import './strings.ts';

/** Routines: the library. Each routine of hers as a card with its exercises, edited in place; New routine at the end (the ready-made ones are offered there). */
export function RoutinesTab({ data }: { data: FitnessData }) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { main } = splitRoutines(data.routines, data.onCalendar);
  return (
    <SortableStack pageId="fitness.routines" className="fit-cols" testId="fit-routines" items={[
      ...main.map((r) => ({ id: `r-${r.id}`, node: <RoutineEditor r={r} data={data} /> })),
      { id: 'new', node: <Link className="ui-btn ui-btn--primary fit-newbtn" to={{ pathname: '/fitness/routine/new', search }} data-testid="fit-new"><Plus className="nav-icon" aria-hidden="true" />{t('fit.newRoutine')}</Link> },
    ]} />
  );
}
