import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Card } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { dowText } from './dates.ts';
import './strings.ts';

export interface StripDay { date: DateKey; line: string; /** nothing special that day */ basic: boolean; done: boolean; today: boolean }

/** "Next 7 days": one short line per day saying what is special. Tap a day for its steps. Done days carry a tick, so the routine shows once. */
export function WeekStrip({ prefix, days, onDay, title, plain }: { prefix: string; days: readonly StripDay[]; onDay: (d: DateKey) => void; title?: string; /** no fixed place on the Today layout (Plan tab) */ plain?: boolean }) {
  const { t, i18n } = useTranslation();
  return (
    <Card className={`rt-week ${plain ? '' : 'rt-o2 '}ui-stack`} data-testid={`${prefix}-week`} data-card={`${prefix}-week`}>
      <div className="ui-card__title">{title ?? t('routine.next7.title')}</div>
      <ul className="rt-days">
        {days.map((d) => (
          <li key={d.date}>
            <button type="button" className="rt-day" data-today={d.today || undefined} data-done={d.done || undefined} data-basic={d.basic || undefined} data-date={d.date} data-testid={`${prefix}-day`}
              aria-label={`${t('routine.next7.open', { day: dowText(d.date, i18n.language, 'long') })} ${d.line}${d.done ? `, ${t('routine.next7.done')}` : ''}`} onClick={() => onDay(d.date)}>
              <b className="rt-day__dow">{dowText(d.date, i18n.language)}</b>
              <span className="rt-day__line" data-testid={`${prefix}-day-line`}>{d.line}</span>
              <span className="rt-day__mark" aria-hidden="true">{d.done && <Check className="rt-day__check" />}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
