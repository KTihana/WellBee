import { useTranslation } from 'react-i18next';
import { CalendarPlus, Moon, Wind } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { AddToCalendarButton, createRoutine } from '../calendar';
import { useCalmUi } from '../calm/ui.ts';
import { useWindDown } from './windDown.ts';
import './strings.ts';

/** The wind-down routine as a suggestion: steps, time, "Add to calendar" (a toggle: tap again to take it off). */
export function WindDownCard() {
  const { t } = useTranslation();
  const w = useWindDown();
  const calm = useCalmUi((s) => s.show);
  const steps = (w.routine ?? w.draft).steps;
  if (w.loading) return null; // drawn once, with its final steps and button
  return (
    <Card className="sleep-wd" data-testid="sleep-winddown">
      <div className="sleep-wd__head">
        <div className="ui-card__title">{t('sleep.wd.title')}</div>
      </div>
      <ol className="sleep-wd__steps" data-testid="wd-steps">
        {steps.map((s) => <li key={s.id}>{s.title}</li>)}
      </ol>
      <AddToCalendarButton routine={w.routine} draft={w.draft} create={() => createRoutine(w.draft)} testId="wd-atc" />
      <div className="sleep-wd__foot">
        <Button size="sm" onClick={() => calm('breathing')} data-testid="wd-breathe"><Wind className="nav-icon" aria-hidden="true" />{t('sleep.wd.breathe')}</Button>
      </div>
    </Card>
  );
}

/** One row for the Routines list: the same suggestion with "Add to calendar". Renders nothing once a wind-down routine exists. */
export function WindDownSuggestion() {
  const { t } = useTranslation();
  const w = useWindDown();
  if (w.routine || w.loading) return null;
  return (
    <div className="routine-row" data-testid="routine-suggestion">
      <div className="routine-row__main">
        <span className="routine-row__icon" data-kind="custom"><Moon className="nav-icon" aria-hidden="true" /></span>
        <span className="routine-row__text">
          <span className="routine-row__name">{w.draft.name}</span>
          <span className="ui-muted">{t('sleep.wd.suggestion')} · {t('sleep.wd.at', { time: w.time })}</span>
        </span>
      </div>
      <button type="button" className="routine-toggle" onClick={() => void w.toggle()} data-testid="routine-use">
        <CalendarPlus className="routine-toggle__check" aria-hidden="true" />{t('routines.addShort')}
      </button>
    </div>
  );
}
