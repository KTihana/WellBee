import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { compareMonths, monthRange, periodOf, type HistDay } from '../../lib/careHistory.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { addDays } from '../../lib/recurrence.ts';
import { dowText } from './dates.ts';
import './strings.ts';

export type HistData = Readonly<Record<DateKey, HistDay>>;

/**
 * History (Progress tab): the recent days with a one-line summary and one mark per day (filled = routine done, ring = some steps). Tap a day for its
 * sheet (the same sheet as in Plan), where past days can be ticked afterwards. The one month calendar lives in Plan. Nothing to show -> no card.
 */
export function HistoryCard({ prefix, today, data, lineOf, onOpen }: { prefix: string; today: DateKey; data: HistData; lineOf: (d: DateKey) => string; onOpen: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const recent: DateKey[] = [];
  for (let d = today, n = 0; n < 90 && recent.length < 14; d = addDays(d, -1), n++) { const h = data[d]; if (h && (h.status !== 'none' || h.face || h.extra)) recent.push(d); }
  if (!recent.length) return null;
  return (
    <Card className="rt-history ui-stack" data-testid={`${prefix}-history`} data-card={`${prefix}-history`}>
      <div className="ui-card__title">{t('routine.hist.title')}</div>
      <ul className="rt-recent" data-testid={`${prefix}-recent`}>
        {recent.map((d) => (
          <li key={d}>
            <button type="button" className="rt-day" data-done={data[d].status === 'done' || undefined} onClick={() => onOpen(d)} data-testid={`${prefix}-recent-day`}>
              <b className="rt-day__dow">{dowText(d, lang)} {Number(d.slice(8))}</b>
              <span className="rt-day__line">{lineOf(d)}</span>
              <span className="rt-cal__mark" data-status={data[d].status} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** This month against last month: routine days done, the average check-in face, sessions. Shown only when both months have data. */
export function CompareCard({ prefix, today, data, extraLabel }: { prefix: string; today: DateKey; data: HistData; extraLabel?: string }) {
  const { t } = useTranslation();
  const a = monthRange(today, 0), b = monthRange(today, 1);
  const cmp = compareMonths(periodOf(data, a.first, a.last), periodOf(data, b.first, b.last));
  if (!cmp) return null;
  const word = (f?: string) => (f ? t(`today.mood.level.${f}`) : '–');
  const rows: [string, string, string][] = [
    [t('routine.hist.days'), String(cmp.cur.routineDays), String(cmp.prev.routineDays)],
    ...(cmp.cur.face || cmp.prev.face ? [[t('routine.hist.avg'), word(cmp.cur.face), word(cmp.prev.face)] as [string, string, string]] : []),
    ...(extraLabel && (cmp.cur.extras || cmp.prev.extras) ? [[extraLabel, String(cmp.cur.extras), String(cmp.prev.extras)] as [string, string, string]] : []),
  ];
  return (
    <Card className="rt-compare-card ui-stack" data-testid={`${prefix}-compare`} data-card={`${prefix}-compare`}>
      <div className="ui-card__title">{t('routine.hist.compare')}</div>
      <div className="rt-cmp" role="table">
        <div className="rt-cmp__row rt-cmp__row--head" role="row"><span /><span role="columnheader">{t('routine.hist.thisMonth')}</span><span role="columnheader">{t('routine.hist.lastMonth')}</span></div>
        {rows.map(([l, x, y]) => <div key={l} className="rt-cmp__row" role="row"><span role="rowheader">{l}</span><b role="cell">{x}</b><span role="cell">{y}</span></div>)}
      </div>
    </Card>
  );
}
