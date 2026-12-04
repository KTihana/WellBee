import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { TickMark } from '../../components/ui/Tick.tsx';
import { startPeriod } from '../cycle/actions.ts';
import { DaySheet } from '../cycle/DaySheet.tsx';
import { useCycle } from '../cycle/store.ts';
import { periodCardKind, readPeriodDismissed, writePeriodDismissed } from '../cycle/todayCard.ts';
import { useSectionOn } from '../../lib/sections.ts';
import '../cycle/strings.ts';

/**
 * From 2 days before the predicted start until it is logged: "Period started today?" Yes / Not yet (Not yet hides it for the day).
 * During the period: the daily log (flow drops + symptom chips) instead. Same card pattern as the dream prompt.
 */
export function PeriodCard({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const { loaded, today, periods, status, paused } = useCycle();
  const targetDay = day ?? today;
  const [dismissed, setDismissed] = useState(readPeriodDismissed);
  const [sheet, setSheet] = useState(false);
  const cycleOn = useSectionOn('cycle');
  const kind = loaded && cycleOn ? periodCardKind(status, targetDay, dismissed, paused) : null;
  if (!kind) return null;
  // One card, one row: the prompt buttons and the logged state take the same height, so tapping "Yes" changes the content in place only.
  const log = kind === 'log';
  return (
    <>
      <Card className="checkin period-card" data-testid={log ? 'checkin-period-log' : 'checkin-period'}>
        <div className="ui-card__title">{t(log ? 'cycle.log.title' : 'cycle.prompt.title')}</div>
        <div className="period-prompt__actions">
          {log ? (
            <>
              <div className="period-prompt__done cal-occ--done" data-testid="period-logged"><TickMark /><span>{status.kind === 'on' ? t('cycle.dayN', { n: status.day }) : ''}</span></div>
              <Button onClick={() => setSheet(true)} data-testid="period-details">{t('cycle.log.details')}<ChevronRight className="nav-icon" aria-hidden="true" /></Button>
            </>
          ) : (
            <>
              <Button variant="primary" onClick={() => void startPeriod(targetDay, periods)} data-testid="period-prompt-yes">{t('cycle.prompt.yes')}</Button>
              <Button onClick={() => { writePeriodDismissed(targetDay); setDismissed(targetDay); }} data-testid="period-prompt-no">{t('cycle.prompt.no')}</Button>
            </>
          )}
        </div>
      </Card>
      <DaySheet date={sheet ? targetDay : null} onClose={() => setSheet(false)} />
    </>
  );
}
