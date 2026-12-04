import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { Card } from '../../components/ui';
import { CHECKED, FOLDS, SOURCES, TABLES, type GuideTable } from './guide.ts';
import { shortDay } from '../calendar/dates.ts';
import './guideStrings.ts';
import './peptides.css';

/** One fold of the guide: the title is the disclosure, the statements follow with the numbers of the sources they cite. */
export function GuideFold({ id, startOpen }: { id: string; startOpen?: boolean }) {
  const { t } = useTranslation();
  const f = FOLDS.find((x) => x.id === id)!;
  const [open, setOpen] = useState(!!startOpen);
  return (
    <Card className="ui-stack pept-fold" data-testid={`pept-fold-${id}`} data-flag={f.flag ? 'yes' : undefined}>
      <button type="button" className="pept-fold__head" aria-expanded={open} onClick={() => setOpen(!open)} data-testid={`pept-fold-${id}-toggle`}>
        <h2 className="ui-card__title">{t(`pept.guide.${id}.title`)}</h2>
        <ChevronDown className="sheet__chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="pept-fold__body">
          {f.items.map((i, idx) => (
            <Fragment key={i.k}>
              <p className="pept-fold__p">{t(`pept.guide.${id}.${i.k}`)}{i.src.length > 0 && <sup className="pept-fold__src" aria-label={t('pept.guide.cite', { n: i.src.join(', ') })}> [{i.src.join(', ')}]</sup>}</p>
              {idx === 0 && (TABLES[id] ?? []).map((tb) => <GuideTableView key={tb.id} tb={tb} />)}
            </Fragment>
          ))}
          {id === 'flags' && <p className="pept-fold__p"><b>{t('pept.guide.flags.call')}</b></p>}
        </div>
      )}
    </Card>
  );
}

/** The sources, numbered as cited, each with the day it was checked. */
export function SourcesFold() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Card className="ui-stack pept-fold" data-testid="pept-fold-sources">
      <button type="button" className="pept-fold__head" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="pept-fold-sources-toggle">
        <h2 className="ui-card__title">{t('pept.guide.sources')}</h2>
        <ChevronDown className="sheet__chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="pept-fold__body">
          <p className="ui-muted pept-fold__p">{t('pept.guide.checked', { date: shortDay(CHECKED, i18n.language) + ' ' + CHECKED.slice(0, 4) })}</p>
          <ol className="pept-sources">
            {SOURCES.map((s) => <li key={s.n} value={s.n}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}
          </ol>
        </div>
      )}
    </Card>
  );
}

/** A compact table of the guide: head row, plain cells (decimal commas in Croatian), the sources it cites under the caption. */
function GuideTableView({ tb }: { tb: GuideTable }) {
  const { t, i18n } = useTranslation();
  const hr = i18n.language === 'hr';
  const cell = (c: string) => (c.startsWith('t:') ? t(`pept.guide.tbl.${c.slice(2)}`) : (hr ? c.replace(/(\d)\.(\d)/g, '$1,$2') : c).replace('{wk}', t('pept.guide.tbl.wk')).replace('{max}', t('pept.guide.tbl.maxw')));
  return (
    <div className="pept-tbl" data-left={tb.left || undefined} data-testid={`pept-tbl-${tb.id}`}>
      {tb.cap && <p className="pept-tbl__cap">{t(`pept.guide.tbl.${tb.cap}`, { mg: tb.capMg })}<sup className="pept-fold__src"> [{tb.src.join(', ')}]</sup></p>}
      <table>
        <thead><tr>{tb.head.map((h, i) => <th key={i} scope="col">{h ? cell(h) : ''}</th>)}</tr></thead>
        <tbody>{tb.rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => (ci === 0 ? <th key={ci} scope="row">{cell(c)}</th> : <td key={ci}>{cell(c)}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}
