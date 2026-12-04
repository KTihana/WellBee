import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { recentWorkouts, weekStreaks } from '../../lib/fitness/stats.ts';
import type { FitnessData } from './hooks.ts';
import './strings.ts';
import { routineLabel } from './names.ts';

/** "Recent workouts": the last four, newest first. */
export function RecentCard({ data }: { data: FitnessData }) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const list = recentWorkouts(data.workouts, 4);
  if (!list.length) return null;
  return (
    <Card className="ui-stack fit-card" data-testid="fit-recent">
      <h2 className="fit-title">{t('fit.recent.title')}</h2>
      <ul className="fit-rows">
        {list.map((w) => (
          <li key={w.id} className="fit-row">
            <span className="fit-row__text"><span className="fit-row__name">{routineLabel(w.routineId, w.title)}</span><span className="ui-muted">{new Date(`${w.date}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' })}</span></span>
            <span className="fit-row__value">{t('fit.recent.min', { n: w.durationMin })}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Weeks in a row with a workout. Only shown from two weeks on; the best is shown only when it beats the current one. No guilt copy. */
export function StreakCard({ data }: { data: FitnessData }) {
  const { t } = useTranslation();
  const { current, best } = weekStreaks(data.workouts, data.today);
  if (current < 2 && best < 2) return null;
  return (
    <Card className="ui-stack fit-card" data-testid="fit-streak">
      <h2 className="fit-title">{t('fit.streak.title')}</h2>
      {current >= 2 && <div className="fit-big" data-testid="fit-streak-now">{t('fit.streak.current', { count: current })}</div>}
      {best >= 2 && best > current && <div className="ui-muted" data-testid="fit-streak-best">{t('fit.streak.best', { count: best })}</div>}
    </Card>
  );
}
