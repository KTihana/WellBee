import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import { regularity, sleepDebt, weekSeries } from '../../lib/sleep.ts';
import { lenText } from './format.ts';
import './strings.ts';
import { useSleepGoal } from './useSleepGoal.ts';

/** Sleep debt (rolling 7 nights vs the goal) and regularity (bed and wake within the house-rule 60 min). Calm numbers, never an alarm. */
export function StatsCard({ end, entries }: { end: DateKey; entries: SleepEntry[] }) {
  const { t } = useTranslation();
  const [why, setWhy] = useState(false);
  const goal = useSleepGoal();
  const debt = sleepDebt(weekSeries(entries, end), goal);
  const reg = regularity(entries, end);
  const goalLen = lenText(t, goal);
  const hasDebt = debt.nights >= 3;
  const hasReg = reg.nights >= 3;
  if (!hasDebt && !hasReg) return null; // no empty widgets: appears once there is something to say
  return (
    <Card className="sleep-stats" data-testid="sleep-stats">
      <div className="ui-card__title">{t('sleep.stats.title')}</div>
      <div className="sleep-stats__row">
        {hasDebt && (
          <div className="sleep-stats__item" data-testid="stat-debt">
            <span className="ui-muted">{t('sleep.stats.debt')}</span>
            <span className="sleep-stats__big">{debt.debtMin < 15 ? t('sleep.stats.debtNone') : t('sleep.stats.debtValue', { len: lenText(t, debt.debtMin) })}</span>
            <span className="ui-muted">{t('sleep.stats.debtSub', { len: goalLen, n: debt.nights })}</span>
          </div>
        )}
        {hasReg && (
          <div className="sleep-stats__item" data-testid="stat-regular">
            <span className="ui-muted">{t('sleep.stats.regular')}</span>
            <span className="sleep-stats__big">{t('sleep.stats.regVal', { within: reg.within, n: reg.nights })}</span>
            <span className="ui-muted">{t('sleep.stats.regSub', { min: reg.toleranceMin })}</span>
          </div>
        )}
      </div>
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="stats-why-toggle">{t('sleep.stats.why')}</Disclosure>
      {why && (
        <div className="sleep-why" data-testid="stats-why">
          <p className="ui-muted">{t('sleep.stats.debtWhy')}</p>
          <p className="ui-muted">{t('sleep.stats.goalNote', { len: goalLen })}</p>
          <p className="ui-muted">{t('sleep.stats.regWhy', { min: reg.toleranceMin })}</p>
        </div>
      )}
    </Card>
  );
}
