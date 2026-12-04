import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Card, Disclosure, SwipeRow } from '../../components/ui';
import type { HomeReading } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { BP_SOURCES, SIMPLE, SUGAR_SOURCES, average, bpCategory, isSimple, mainContext, bpVeryHigh, dailySeries, ofKind, earlierReadings, sugarCategory, sugarVeryOff, type ReadingKind } from '../../lib/readings.ts';
import { addDays } from '../../lib/recurrence.ts';
import { shortDay } from '../calendar/dates.ts';
import { LineChart } from '../fitness/LineChart.tsx';
import { dayKey } from '../water/water.ts';
import { bpText, readingName, removeReading } from './readingActions.ts';
import './readingStrings.ts';

const FLAG = { normal: 'normal', elevated: 'high', stage1: 'high', stage2: 'high', crisis: 'high', low: 'low', raised: 'high', high: 'high' } as const;

/** One card per home reading type she has: latest value with its plain category, trend, 7 / 30-day averages, the last three (swipe to remove, tap to edit), Why? with sources. Adding is the page's one Add button. */
export function ReadingCard({ kind, resting = false, onEdit, onAdd }: { kind: ReadingKind; /** pulse only: the card of the resting (morning) readings, with its own trend */ resting?: boolean; onEdit: (r: HomeReading) => void; onAdd: (k: ReadingKind, resting?: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const every = useLog('homeReadings').items;
  const all = useMemo(() => (kind === 'pulse' ? every.filter((r) => r.kind !== 'pulse' || !!r.resting === resting) : every), [every, kind, resting]);
  const list = useMemo(() => ofKind(all, kind), [all, kind]);
  const [why, setWhy] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const simple = isSimple(kind) ? SIMPLE[kind] : null;
  const today = dayKey();
  const last = list[0];
  const earlier = earlierReadings(list);
  const fmt = (n: number, dp = 1) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp });
  const unit = kind === 'bp' ? 'mmHg' : kind === 'glucose' ? 'mmol/L' : simple!.unit;
  const cat = last && kind === 'bp' ? bpCategory(last.sys!, last.dia!) : last && kind === 'glucose' ? sugarCategory(last.mmol!, last.context ?? 'random') : null;
  const doctor = last && (kind === 'bp' ? bpVeryHigh(last.sys!, last.dia!) : kind === 'glucose' ? sugarVeryOff(last.mmol!) : false);
  const ctx = kind === 'glucose' ? mainContext(all, today) : undefined;
  const one = (r: { sys?: number; dia?: number; pulse?: number; mmol?: number; value?: number }) => (kind === 'bp' ? bpText(r as HomeReading) : kind === 'glucose' ? fmt(r.mmol!) : fmt(r.value!, simple!.dp));
  const avgText = (a: ReturnType<typeof average>) => (a ? `${one(a)}${kind === 'bp' && a.pulse ? ` · ${a.pulse} bpm` : ''} ${kind === 'bp' ? '' : unit}`.trim() : null);
  const a7 = average(all, kind, today, 7, ctx), a30 = average(all, kind, today, 30, ctx);
  const series = dailySeries(all, kind, (r) => (kind === 'bp' ? r.sys : kind === 'glucose' ? r.mmol : r.value), today, 30, ctx);
  const from = series.length && series[0].date < addDays(today, -6) ? series[0].date : addDays(today, -6); // from her first reading in the window, at least a week
  const valueText = (r: HomeReading) => (kind === 'bp' ? `${bpText(r)} mmHg${r.pulse ? ` · ${r.pulse} bpm` : ''}` : kind === 'glucose' ? `${fmt(r.mmol!)} mmol/L · ${t(`readings.context.${r.context ?? 'random'}`)}` : `${one(r)} ${unit}`);
  const when = (r: HomeReading) => `${shortDay(r.date, lang)} ${r.time}`;
  const name = readingName(kind, resting);
  const sources = kind === 'bp' ? BP_SOURCES : SUGAR_SOURCES;
  if (!last) return null;
  const hasWhy = !simple && list.length > 1;

  return (
    <Card className="ui-stack labs__card" data-testid={resting ? 'reading-resting' : `reading-${kind}`}>
      <div className="labs__head">
        <h2 className="ui-card__title">{name}</h2>
        {cat && <span className="labs__flag" data-flag={FLAG[cat]} data-testid="reading-cat">{t(`readings.cat.${cat}`)}</span>}
        <button type="button" className="labs__add" onClick={() => onAdd(kind, resting)} aria-label={`${t('readings.add')}: ${name}`} data-testid={resting ? 'reading-resting-add' : `reading-${kind}-add`}><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      <div className="labs__now">
        <span className="labs__value" data-testid="reading-latest">{one(last)}</span>
        <span className="labs__unit">{unit}</span>
        <span className="ui-muted labs__date">{when(last)}</span>
      </div>
      {doctor && <p className="labs__range" data-testid="reading-doctor"><b>{t('readings.doctor')}</b></p>}
      {series.length > 1 && <LineChart testId={resting ? 'reading-resting-chart' : `reading-${kind}-chart`} points={series} from={from} to={today} unit={unit} label={name} decimals={kind === 'bp' ? 0 : kind === 'glucose' ? 1 : simple!.dp} locale={lang === 'hr' ? 'hr-HR' : 'en-GB'} fromLabel={shortDay(from, lang)} toLabel={shortDay(today, lang)} />}
      {(a7 || a30) && (
        <dl className="labs__avg" data-testid="reading-avg">
          {a7 && <div><dt>{t('readings.avg7')}{ctx ? ` · ${t(`readings.context.${ctx}`)}` : ''}</dt><dd>{avgText(a7)}</dd></div>}
          {a30 && <div><dt>{t('readings.avg30')}{ctx ? ` · ${t(`readings.context.${ctx}`)}` : ''}</dt><dd>{avgText(a30)}</dd></div>}
        </dl>
      )}
      {earlier.length > 0 && <ul className="labs__hist" data-testid="reading-hist">
        {earlier.map((r) => (
          <li key={r.id}>
            <SwipeRow id={r.id} revealed={revealed === r.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeReading(r); }} label={`${name} ${valueText(r)}`} testId="reading-item">
              <button type="button" className="labs__row" onClick={() => onEdit(r)} data-testid="reading-row"><span>{shortDay(r.date, lang)}</span><b>{valueText(r)}</b></button>
            </SwipeRow>
          </li>
        ))}
      </ul>}
      {hasWhy && <Disclosure open={why} onToggle={() => setWhy(!why)} testId={`reading-${kind}-why`}>{t('readings.why')}</Disclosure>}
      {why && hasWhy && (
        <div className="labs__why" data-testid="reading-why-panel">
          <p className="ui-muted">{t(kind === 'bp' ? 'readings.whyBp' : 'readings.whySugar')} {t('readings.note')}</p>
          <p className="ui-muted">{t('readings.sources')}: {sources.map((x, i) => <span key={x.url}>{i > 0 ? ', ' : ''}<a href={x.url} target="_blank" rel="noreferrer">{x.label}</a></span>)}</p>
        </div>
      )}
    </Card>
  );
}
