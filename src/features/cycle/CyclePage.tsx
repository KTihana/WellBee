import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Droplet, Pencil } from 'lucide-react';
import { Button, Card, DaySwitcher, Disclosure, SectionHeader, SeeLink, SortableStack } from '../../components/ui';
import { cycleLayout, nextPeriodStart, openPeriod, phaseOn, type PeriodStatus } from '../../lib/cycle.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { dateEyebrow } from '../../pages/Placeholder';
import { endPeriod, startPeriod } from './actions.ts';
import { CycleRing } from './CycleRing.tsx';
import { DaySheet } from './DaySheet.tsx';
import { DayStrip } from './DayStrip.tsx';
import { FlagsCard } from './FlagsCard.tsx';
import { useCycleFlags } from './flags.ts';
import { QuestionCard } from './QuestionCard.tsx';
import { PatternsCard } from './PatternsCard.tsx';
import { PhasesCard } from './PhasesCard.tsx';
import { PhaseTips } from './PhaseTips.tsx';
import { useCycle } from './store.ts';
import './strings.ts';
import './historyStrings.ts';

function shortDate(lang: string, key: DateKey): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Intl.DateTimeFormat(lang === 'hr' ? 'hr-HR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(y, m - 1, d));
}

/** The headline under the ring: "Period in about 9 days" / "Period expected today" / "Period is 3 days late" / "Day 2 of your period". */
function statusLine(t: TFunction, s: PeriodStatus): string | null {
  switch (s.kind) {
    case 'upcoming': return s.inDays === 1 ? t('cycle.status.tomorrow') : t('cycle.status.upcoming', { count: s.inDays });
    case 'today': return t('cycle.status.today');
    case 'late': return t('cycle.status.late', { count: s.days });
    case 'on': return t('cycle.status.on', { n: s.day });
    default: return null;
  }
}

/** Cycle (#/cycle): ring, period status, one button, this phase's tips, recent and predicted days. Empty state: one date entry. */
export default function CyclePage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { loaded, today, model, periods, days, status } = useCycle();
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= today ? paramDay : null;
  const [selectedDay, setSelectedDayState] = useState(validDay ?? today);
  const setSelectedDay = (nextDay: string) => {
    setSelectedDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === today) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };
  const [day, setDay] = useState<DateKey | null>(null);
  const [pickDate, setPickDate] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [when, setWhen] = useState(today);
  const layout = cycleLayout(model);
  const info = phaseOn(model, selectedDay);
  const open = openPeriod(model);
  const openRecord = open ? periods.find((p) => p.start === open.start) : undefined;
  const next = nextPeriodStart(model);
  const line = statusLine(t, status);
  const flags = useCycleFlags();
  return (
    <>
      <SectionHeader eyebrow={dateEyebrow(i18n.language)} title={t('nav.cycle')} />
      <DaySwitcher day={selectedDay} today={today} onChange={setSelectedDay} data-testid="cycle-day" />
      {!loaded ? null : !layout || !info ? (
        <SortableStack pageId="cycle.empty" className="rt-cols" items={[
        { id: 'flags', node: <FlagsCard flags={flags} /> },
        { id: 'start', node: (
        <Card className="cycle-empty ui-stack" data-testid="cycle-empty">
          <div className="ui-card__title">{t('cycle.lastQ')}</div>
          <Button variant="primary" block onClick={() => void startPeriod(selectedDay, periods)} data-testid="cycle-start"><Droplet className="nav-icon" aria-hidden="true" />{t('cycle.started')}</Button>
          {pickDate ? (
            <div className="cycle-empty__date">
              <input type="date" className="ui-input" aria-label={t('cycle.startDate')} max={today} value={when} onChange={(e) => setWhen(e.target.value)} data-testid="cycle-date" />
              <Button onClick={() => { if (when && when <= today) void startPeriod(when, periods); }} data-testid="cycle-add-last">{t('cycle.addLast')}</Button>
            </div>
          ) : (
            <Button onClick={() => setPickDate(true)} data-testid="cycle-earlier">{t('cycle.earlier')}</Button>
          )}
        </Card>) },
        ]} />
      ) : (
        <SortableStack pageId="cycle" className="cycle-grid" items={[
          { id: 'hero', node: (
          <Card className="cycle-hero" data-testid="cycle-main">
            <CycleRing layout={layout} phase={info.phase} />
            <div className="cycle-hero__text">
              <div className="cycle-hero__phase">{t(`cycle.phaseLong.${info.phase}`)}</div>
              <div className="cycle-hero__status cycle-hero__line" data-testid="cycle-status">{line}</div>
              <div className="ui-muted cycle-hero__line">{next && (status.kind === 'upcoming' || status.kind === 'today') ? shortDate(i18n.language, next) : '\u00a0'}</div>
              <div className="cycle-hero__why">
                <Disclosure open={whyOpen} onToggle={() => setWhyOpen(!whyOpen)} testId="cycle-why">{t('cycle.why')}</Disclosure>
              </div>
            </div>
            {status.kind === 'on' && openRecord
              ? (
                <>
                  <Button variant="primary" block onClick={() => void endPeriod(openRecord, selectedDay)} data-testid="cycle-end"><Droplet className="nav-icon" aria-hidden="true" />{t('cycle.ended')}</Button>
                  <Button block onClick={() => setDay(selectedDay)} data-testid="cycle-edit"><Pencil className="nav-icon" aria-hidden="true" />{t('cycle.log.title')}</Button>
                </>
              )
              : (
                <>
                  <Button variant="primary" block onClick={() => void startPeriod(selectedDay, periods)} data-testid="cycle-start"><Droplet className="nav-icon" aria-hidden="true" />{t('cycle.started')}</Button>
                  <Button block onClick={() => setDay(selectedDay)} data-testid="cycle-log-day"><Pencil className="nav-icon" aria-hidden="true" />{t('cycle.log.title')}</Button>
                </>
              )}
            {whyOpen && <p className="ui-muted cycle-note cycle-hero__note">{t('cycle.estimate')}</p>}
          </Card>) },
          { id: 'question', node: <QuestionCard /> },
          { id: 'strip', node: (
          <Card className="cycle-strip-card ui-stack">
            <DayStrip model={model} days={days} today={today} onPick={setDay} />
            <SeeLink to="/cycle/history" data-testid="cycle-history-link">{t('cycle.history.link')}</SeeLink>
          </Card>) },
          { id: 'tips', node: <PhaseTips phase={info.phase} /> },
          { id: 'flags', node: <FlagsCard flags={flags} /> },
          { id: 'patterns', node: <PatternsCard /> },
          { id: 'phases', node: <PhasesCard layout={layout} phase={info.phase} /> },
        ]} />
      )}
      <DaySheet date={day} onClose={() => setDay(null)} />
    </>
  );
}
