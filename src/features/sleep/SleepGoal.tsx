import { useTranslation } from 'react-i18next';
import { useSleepGoal } from './useSleepGoal.ts';
import { lenText } from './format.ts';
import './strings.ts';

/** "Goal 8 h" key of the week chart (read only). Goals are set in Me > Customize > My goals. */
export function GoalKey() {
  const { t } = useTranslation();
  const goal = useSleepGoal();
  return (
    <span className="sleep-week__goalwrap">
      <span className="sleep-week__goal" data-testid="week-goal-key">
        <span className="sleep-week__goal-swatch" aria-hidden="true" />{t('sleep.week.goal', { len: lenText(t, goal) })}
      </span>
    </span>
  );
}
