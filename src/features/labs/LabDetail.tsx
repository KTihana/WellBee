import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, CloseButton, Disclosure } from '../../components/ui';
import type { LabReport } from '../../lib/db/entities.ts';
import { labName, rangeParts, trendOf } from '../../lib/labs/tests.ts';
import { RecReason } from '../dna/DnaReason.tsx';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { shortDay } from '../calendar/dates.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { RangeMarker, type LabEntry } from './LabRows.tsx';
import { Spark } from './Spark.tsx';
import './strings.ts';

interface Props { entry?: LabEntry; reports: LabReport[]; onClose: () => void; onAdd: (test: string) => void; onEdit: (r: LabReport) => void }

/** The full view of one test in a sheet: latest value, range, the chart (3 or more results; with fewer the values are listed), history, Why?. */
export function LabDetail(p: Props) {
  return <Sheet open={!!p.entry} onClose={p.onClose} labelledBy="lab-detail-title">{p.entry && <Body {...p} entry={p.entry} />}</Sheet>;
}

function Body({ entry, reports, onClose, onAdd, onEdit }: Props & { entry: LabEntry }) {
  const { t, i18n } = useTranslation();
  const { test, points, flag } = entry;
  const lang = i18n.language;
  const [why, setWhy] = useState(false);
  const last = points[points.length - 1];
  const name = labName(test, lang);
  const trend = trendOf(points, test.dp);
  const rp = rangeParts(test);
  const recs = useDnaRecs('labs');
  const mine = recs.defaults.filter((r) => test.watch.includes(String(r.value)));
  const early = recs.early.filter((r) => test.watch.includes(String(r.value)));
  return (
    <div className="sheet__body" data-testid="lab-detail">
      <div className="sheet__head"><h2 id="lab-detail-title" className="ui-card__title">{name}</h2><CloseButton onClick={onClose} /></div>
      <div className="labs__now">
        <span className="labs__value" data-testid="lab-detail-latest">{last.value.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: 2 })}</span>
        <span className="labs__unit">{test.unit}</span>
        <span className="ui-muted labs__date">{shortDay(last.date, lang)}</span>
      </div>
      <RangeMarker test={test} value={last.value} />
      <p className="ui-muted labs__range">{t(`labs.flag.${flag}`)} · {t(`labs.range.${rp.kind}`, { low: rp.low, high: rp.high, unit: test.unit })}{trend ? ` · ${t(`labs.trend.${trend}`)}` : ''}</p>
      {points.length >= 3 && <Spark points={points} test={test} label={t('labs.trendOf', { name })} />}
      <ul className="labs__hist" data-testid="lab-hist">
        {[...points].reverse().map((q) => (
          <li key={q.reportId}>
            <button type="button" className="labs__row" onClick={() => { const r = reports.find((x) => x.id === q.reportId); if (r) onEdit(r); }} aria-label={t('labs.open', { name, date: shortDay(q.date, lang) })}>
              <span>{shortDay(q.date, lang)}</span><b>{q.value} {q.unit}</b>
            </button>
          </li>
        ))}
      </ul>
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="lab-why">{t('labs.why')}</Disclosure>
      {why && (
        <div className="labs__why" data-testid="lab-why-panel">
          <p className="ui-muted">{t('labs.sourceLine')} <a href={test.sourceUrl} target="_blank" rel="noreferrer">{test.source}</a>. {t('labs.sourceNote')}</p>
          {(mine.length > 0 || early.length > 0) && <p>{t('labs.dnaLine')}</p>}
          <RecReason recs={mine} />
          <RecReason recs={early} early />
        </div>
      )}
      <div className="sheet__actions"><Button variant="primary" className="sheet__save" onClick={() => onAdd(test.id)} data-testid="lab-add-one"><Plus className="nav-icon" aria-hidden="true" />{t('labs.addOne')}</Button></div>
    </div>
  );
}
