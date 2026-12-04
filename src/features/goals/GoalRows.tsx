import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '../../components/ui';
import type { UserGoal } from '../../lib/db/goal-entities.ts';
import { GoalSheet } from './GoalSheet.tsx';
import { goalName } from './format.ts';
import { useGoals } from './useGoals.ts';
import './strings.ts';
import './goals.css';

/** My goals, personal ones: one slim row each (name, "2 of 4", a thin progress bar). Milestones live in the goal's sheet. */
export function GoalRows() {
  const { t } = useTranslation();
  const { rows, data } = useGoals();
  const [open, setOpen] = useState<UserGoal | 'new' | null>(null);
  return (
    <>
      {rows.map(({ goal, progress }) => (
        <button type="button" key={goal.id} className="goal-row goal-row--user" onClick={() => setOpen(goal)} data-testid="goal-item">
          <span className="goal-row__top">
            <span className="goal-row__title">{goalName(t, goal)}</span>
            {progress.total > 0 && <span className="goal-row__count" data-testid="goal-count">{t('goals.of', { done: progress.done, total: progress.total })}</span>}
          </span>
          <span className="ui-progress goal-row__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.fraction * 100)} aria-label={goalName(t, goal)}>
            <span style={{ width: `${progress.fraction * 100}%` }} />
          </span>
        </button>
      ))}
      <Button variant="primary" className="goals__add" onClick={() => setOpen('new')} data-testid="goal-add"><Plus className="nav-icon" aria-hidden="true" />{t('goals.add')}</Button>
      <GoalSheet goal={open} data={data} onClose={() => setOpen(null)} />
    </>
  );
}
