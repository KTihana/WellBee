import { useTranslation } from 'react-i18next';
import { Card, Tick } from '../../components/ui';
import { dayOf } from '../../lib/experiments.ts';
import { nameOf, toggleTick } from './actions.ts';
import { useExperiments } from './useExperiments.ts';
import './strings.ts';
import './experiments.css';

/** Today: one tick row per running experiment, nothing when none runs. Ticking never changes the card's size. */
export function ExperimentToday() {
  const { t } = useTranslation();
  const { running, today } = useExperiments();
  if (!running.length) return null;
  return (
    <Card className="exp-today ui-stack" data-testid="exp-today">
      <div className="ui-card__title">{t('exp.todayTitle')}</div>
      <div className="exp-today__list">
        {running.map(({ exp, ticks }) => {
          const name = nameOf(exp), { day, of } = dayOf(exp, today);
          return (
            <div className="exp-today__row" key={exp.id}>
              <Tick id={`exp-today-${exp.id}`} label={t('exp.tickToday', { name })} checked={ticks.includes(today)} onChange={() => void toggleTick(exp.id, today)} data-testid="exp-today-tick" />
              <label htmlFor={`exp-today-${exp.id}`} className="exp-today__main"><span className="exp-today__name">{name}</span><span className="ui-muted">{t('exp.dayOf', { day, of })}</span></label>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
