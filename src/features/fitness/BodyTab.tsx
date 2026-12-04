import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Plus } from 'lucide-react';
import { Button, CloseButton, Disclosure, RemoveButton, SortableStack } from '../../components/ui';
import type { BodyEntry } from '../../lib/db/entities.ts';
import { round1, trendSeries } from '../../lib/fitness.ts';
import { useLog } from '../../lib/log';
import { addDays } from '../../lib/recurrence.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { removeMeasureEntry, saveMeasures, type Measures } from './actions.ts';
import { LineChart } from './LineChart.tsx';
import { NumBox } from './NumBox.tsx';
import { PhotosCard } from './PhotosTab.tsx';
import { useFitPrefs } from './prefs.ts';
import './strings.ts';

export const METRICS = [
  { key: 'weightKg', id: 'weight', unit: 'kg' },
  { key: 'waistCm', id: 'waist', unit: 'cm' },
  { key: 'thighCm', id: 'thigh', unit: 'cm' },
  { key: 'hipsCm', id: 'hips', unit: 'cm' },
  { key: 'chestCm', id: 'chest', unit: 'cm' },
  { key: 'armCm', id: 'arm', unit: 'cm' },
  { key: 'bodyFatPct', id: 'fat', unit: '%' },
] as const;
export type Metric = (typeof METRICS)[number];
export type Pt = { id: string; date: string; value: number };

/** One value per day per measurement (the latest save of that day wins), oldest first. Weight lives here too: the same body records the rest of the app reads. */
export function useMeasures() {
  const log = useLog('bodyLog');
  return useMemo(() => {
    const out = {} as Record<Metric['key'], Pt[]>;
    for (const m of METRICS) {
      const byDay = new Map<string, { id: string; v: number; at: string }>();
      for (const e of log.items as BodyEntry[]) {
        const v = e[m.key];
        if (typeof v !== 'number' || !(v > 0)) continue;
        const cur = byDay.get(e.date);
        if (!cur || e.updatedAt >= cur.at) byDay.set(e.date, { id: e.id, v, at: e.updatedAt });
      }
      out[m.key] = [...byDay].map(([date, x]) => ({ id: x.id, date, value: x.v })).sort((a, b) => a.date.localeCompare(b.date));
    }
    return { series: out, loading: log.loading, rawItems: log.items as BodyEntry[] };
  }, [log.items, log.loading]);
}

export const useLoc = () => { const { i18n } = useTranslation(); return i18n.language === 'hr' ? 'hr-HR' : 'en-GB'; };

export const useNum = () => { const loc = useLoc(); return (v: number) => v.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };

/** A tiny trend line (no axes) for the measurement rows. */
export function Spark({ pts, compact }: { pts: Pt[]; compact?: boolean }) {
  const vals = pts.map((p) => p.value);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const t0 = Date.parse(pts[0].date), t1 = Math.max(Date.parse(pts[pts.length - 1].date), t0 + 1);
  const line = pts.map((p) => `${(((Date.parse(p.date) - t0) / (t1 - t0)) * 100).toFixed(2)},${(36 - ((p.value - lo) / span) * 32).toFixed(2)}`).join(' ');
  return <svg className={compact ? 'fit-spark fit-spark--inline' : 'fit-spark'} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polyline points={line} fill="none" vectorEffect="non-scaling-stroke" /></svg>;
}

/** Change since the first entry, and for weight the smoothed average (only when it differs from the value). */
export function useFacts(m: Metric, pts: Pt[]) {
  const num = useNum();
  const goal = useFitPrefs((s) => s.weightGoalKg);
  if (!pts || pts.length === 0) {
    return { last: undefined, goal, trendText: null, deltaText: null };
  }
  const last = pts[pts.length - 1];
  const delta = pts.length > 1 ? round1(last.value - pts[0].value) : 0;
  const trend = m.key === 'weightKg' ? trendSeries(pts.map((p) => ({ date: p.date, kg: p.value }))).at(-1)?.trend : undefined;
  return { last, goal, trendText: trend != null && num(trend) !== num(last.value) ? num(trend) : null, deltaText: delta ? `${delta > 0 ? '+' : '\u2212'}${num(Math.abs(delta))} ${m.unit}` : null };
}

/** One measurement row: flat hairline row inside "All measures" card, or standalone card on BodyTab. */
export function MeasureRow({ m, pts, onOpen, flat }: { m: Metric; pts: Pt[]; onOpen: () => void; flat?: boolean }) {
  const { t } = useTranslation();
  const num = useNum();
  const f = useFacts(m, pts);
  const hasEntries = pts && pts.length > 0;
  const name = t(`fit.body.${m.id}`);

  if (flat) {
    return (
      <button
        type="button"
        className="fit-mrow"
        onClick={onOpen}
        aria-label={t('fit.body.open', { name })}
        data-testid={`body-${m.id}`}
      >
        <span className="fit-mrow__left">
          <span className="fit-mrow__name">{name}</span>
          {f.deltaText && <span className="fit-mrow__delta ui-muted">{f.deltaText}</span>}
        </span>
        <span className="fit-mrow__right">
          {pts && pts.length > 1 && <Spark pts={pts} compact />}
          <span
            className={`fit-mrow__val${hasEntries ? '' : ' fit-mrow__val--empty'}`}
            data-testid={`body-${m.id}-value`}
          >
            {hasEntries && f.last ? `${num(f.last.value)}\u00A0${m.unit}` : '—'}
          </span>
          <ChevronRight className="nav-icon fit-mrow__chev" aria-hidden="true" />
        </span>
      </button>
    );
  }

  return (
    <div className="ui-card fit-measure" data-open={true} onClick={onOpen} data-testid={`body-${m.id}`} style={{ cursor: 'pointer' }}>
      <span className="fit-measure__text">
        <button type="button" className="fit-title fit-measure__open" onClick={(e) => { e.stopPropagation(); onOpen(); }} aria-label={t('fit.body.open', { name })}>{name}</button>
        {f.deltaText ? <span className="ui-muted">{f.deltaText}</span> : !hasEntries ? <span className="ui-muted">{t('fit.body.noHistory')}</span> : null}
      </span>
      <span className="fit-measure__value" data-testid={`body-${m.id}-value`}>
        {hasEntries && f.last ? `${num(f.last.value)} ${m.unit}` : `— ${m.unit}`}
      </span>
      {pts && pts.length > 1 && <Spark pts={pts} />}
    </div>
  );
}

/** The full chart of one measurement with history log, deltas and remove action. */
export function ChartSheet({ m, pts, today, onClose }: { m: Metric; pts: Pt[]; today: string; onClose: () => void }) {
  const { t } = useTranslation();
  const loc = useLoc();
  const num = useNum();
  const f = useFacts(m, pts);
  const from = pts.length > 0 && pts[0].date < addDays(today, -89) ? addDays(today, -89) : pts[0]?.date ?? today;
  const shown = pts.filter((p) => p.date >= from);
  return (
    <div className="sheet__body" data-testid="body-chart-sheet">
      <div className="sheet__head">
        <h2 id="body-chart-title" className="ui-card__title">{t(`fit.body.${m.id}`)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {f.last ? (
        <div>
          <div className="fit-big">{num(f.last.value)} {m.unit}</div>
          {(f.trendText || (m.key === 'weightKg' && f.goal != null) || f.deltaText) && (
            <div className="ui-muted" style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', marginBlockStart: 'var(--space-1)' }}>
              {f.deltaText && <span>{t('fit.body.totalChange')}: {f.deltaText}</span>}
              {f.trendText && <span>{t('fit.weight.avg', { kg: f.trendText })}</span>}
              {m.key === 'weightKg' && f.goal != null && <span>{t('fit.weight.goal', { kg: num(f.goal) })}</span>}
            </div>
          )}
        </div>
      ) : (
        <p className="ui-muted">{t('fit.body.noHistory')}</p>
      )}
      {pts.length > 0 && (
        <LineChart
          testId={`body-${m.id}-chart`}
          tone="accent"
          points={shown.length > 1 ? shown : pts}
          from={shown.length > 1 ? from : pts[0].date}
          to={today}
          unit={m.unit}
          label={t(`fit.body.${m.id}`)}
          goal={m.key === 'weightKg' ? f.goal : undefined}
          decimals={1}
          locale={loc}
          fromLabel={new Date(`${(shown.length > 1 ? from : pts[0].date)}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' })}
          toLabel={t('fit.today')}
        />
      )}
      {pts.length > 0 && (
        <div style={{ marginBlockStart: 'var(--space-4)', display: 'grid', gap: 'var(--space-2)' }}>
          <h3 className="fit-title" style={{ fontSize: 'var(--text-chip)' }}>
            {t('fit.body.history')} ({pts.length})
          </h3>
          <ul className="fit-rows" style={{ maxHeight: '220px', overflowY: 'auto' }}>
            {[...pts].reverse().map((entry, idx, arr) => {
              const older = arr[idx + 1];
              const diff = older ? round1(entry.value - older.value) : null;
              return (
                <li key={entry.id} className="fit-row" style={{ minHeight: '36px' }}>
                  <div className="fit-row__text">
                    <span className="fit-row__name" style={{ fontSize: 'var(--text-chip)' }}>
                      {new Date(`${entry.date}T12:00:00`).toLocaleDateString(loc, {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    {diff != null && diff !== 0 && (
                      <span className="ui-muted" style={{ fontSize: 'var(--text-eyebrow)' }}>
                        {diff > 0 ? `+${num(diff)}` : num(diff)} {m.unit} {t('fit.body.sinceLast').toLowerCase()}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <span className="fit-row__value" style={{ fontSize: 'var(--text-chip)' }}>
                      {num(entry.value)} {m.unit}
                    </span>
                    <RemoveButton
                      label={`${t('calendar.sheet.delete')} ${entry.date}`}
                      onClick={() => {
                        if (window.confirm(t('fit.body.deleteConfirm'))) {
                          void removeMeasureEntry(entry.id);
                        }
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** "Add measurements": every field is optional; saves all entered values for the selected day so graphs accumulate data over time. */
export function AddSheet({ onClose, last, today }: { onClose: () => void; last: Measures; today: string }) {
  const { t } = useTranslation();
  const [vals, setVals] = useState<Measures>(last);
  const [more, setMore] = useState(false);
  const [day, setDay] = useState(today);
  const goal = useFitPrefs((s) => s.weightGoalKg);
  const [goalTxt, setGoalTxt] = useState(goal != null ? String(goal) : '');
  const save = async () => {
    const patch: Measures = {};
    for (const m of METRICS) {
      const v = vals[m.key];
      if (typeof v === 'number' && v > 0) patch[m.key] = round1(v);
    }
    const g = parseFloat(goalTxt.replace(',', '.'));
    if (goalTxt.trim() === '') useFitPrefs.getState().setWeightGoal(undefined);
    else if (Number.isFinite(g) && g >= 20 && g <= 400) useFitPrefs.getState().setWeightGoal(round1(g));
    await saveMeasures(patch, /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today ? day : today);
    onClose();
  };
  return (
    <div className="sheet__body" data-testid="body-form">
      <div className="sheet__head">
        <h2 id="body-add-title" className="ui-card__title">{t('fit.body.addTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', marginBlockEnd: 'var(--space-3)' }}>
        <span className="field__label">{t('fit.weight.dayLabel')}</span>
        <input
          className="ui-input"
          type="date"
          max={today}
          value={day}
          onChange={(e) => setDay(e.target.value)}
          data-testid="body-day"
          style={{ width: 'auto', minWidth: '150px' }}
        />
      </label>
      <div className="fit-boxes fit-boxes--2">
        {METRICS.map((m) => (
          <NumBox
            key={m.key}
            label={`${t(`fit.body.${m.id}`)} (${m.unit})`}
            value={vals[m.key]}
            decimal
            onChange={(v) => setVals((c) => ({ ...c, [m.key]: v }))}
            testId={`body-in-${m.id}`}
          />
        ))}
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="body-more">
        {more ? t('log.less') : t('fit.weight.goalLabel')}
      </Disclosure>
      {more && (
        <label className="fit-log__goal">
          <span className="field__label">{t('fit.weight.goalLabel')}</span>
          <input
            className="ui-input"
            type="text"
            inputMode="decimal"
            value={goalTxt}
            onChange={(e) => setGoalTxt(e.target.value)}
            data-testid="body-goal"
          />
        </label>
      )}
      <div className="sheet__actions">
        <Button variant="primary" className="sheet__save" onClick={() => void save()} data-testid="body-save">
          {t('calendar.sheet.save')}
        </Button>
      </div>
    </div>
  );
}

/** Body tab: one column, one card per measurement with data (weight and its trend first), then the in-flow Add button. Drag to reorder. */
export function BodyTab({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const { series, loading } = useMeasures();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Metric['key'] | null>(null);
  const targetDay = day ?? dayKey();
  const last = useMemo(() => { const o: Measures = {}; for (const m of METRICS) { const p = series[m.key].at(-1); if (p) o[m.key] = p.value; } return o; }, [series]);
  if (loading) return null;
  const rows = METRICS.filter((m) => series[m.key].length).map((m) => ({ id: m.key as string, node: <MeasureRow key={m.key} m={m} pts={series[m.key]} onOpen={() => setView(m.key)} /> }));
  return (
    <>
      <SortableStack pageId="fitness.body" className="rt-sub" testId="fit-body" items={[
        ...rows,
        { id: 'photos', node: <PhotosCard day={targetDay} /> },
        { id: 'add', node: <Button variant="primary" className="fit-newbtn" onClick={() => setOpen(true)} data-testid="body-add"><Plus className="nav-icon" aria-hidden="true" />{t('fit.body.add')}</Button> },
      ]} />
      <Sheet open={!!view} onClose={() => setView(null)} labelledBy="body-chart-title">{view && <ChartSheet m={METRICS.find((m) => m.key === view)!} pts={series[view]} today={targetDay} onClose={() => setView(null)} />}</Sheet>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="body-add-title">{open && <AddSheet onClose={() => setOpen(false)} last={last} today={targetDay} />}</Sheet>
    </>
  );
}
