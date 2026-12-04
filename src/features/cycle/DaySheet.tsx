import { useTranslation } from 'react-i18next';
import { Droplet } from 'lucide-react';
import { Button, CloseButton, RemoveButton } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { endPeriod, removePeriod, startPeriod } from './actions.ts';
import { DayLog } from './DayLog.tsx';
import { useCycle } from './store.ts';
import './strings.ts';

/** "Monday 9 November" / "ponedjeljak, 9. studenoga" for a date key. */
export function longDate(lang: string, key: DateKey): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Intl.DateTimeFormat(lang === 'hr' ? 'hr-HR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d));
}

/** Any past day (or today): its daily log, plus the one period action that fits that day (started / ended / remove). */
export function DaySheet({ date, onClose }: { date: DateKey | null; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { periods, model } = useCycle();
  const covering = date ? model.periods.find((p) => p.start <= date && date <= p.end) : undefined;
  const record = covering ? periods.find((p) => p.start === covering.start) : undefined;
  return (
    <Sheet open={!!date} onClose={onClose} labelledBy="cycle-day-title">
      {date && (
        <div className="sheet__body">
          <div className="sheet__head">
            <h2 id="cycle-day-title" className="ui-card__title">{longDate(i18n.language, date)}</h2>
            <CloseButton onClick={onClose} />
          </div>
          <DayLog date={date} />
          {!record && !covering && (
            <Button onClick={() => { void startPeriod(date, periods); onClose(); }} data-testid="day-period-start"><Droplet className="nav-icon" aria-hidden="true" />{t('cycle.log.startedHere')}</Button>
          )}
          {record && record.start !== date && record.end !== date && (
            <Button onClick={() => { void endPeriod(record, date); onClose(); }} data-testid="day-period-end"><Droplet className="nav-icon" aria-hidden="true" />{t('cycle.log.endedHere')}</Button>
          )}
          {record && record.start === date && (
            <RemoveButton onClick={() => { void removePeriod(record); onClose(); }} data-testid="day-period-remove" />
          )}
        </div>
      )}
    </Sheet>
  );
}
