import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus } from 'lucide-react';
import { Button, Card, SortableStack, Tick } from '../../components/ui';
import type { ExperimentPreset, ExperimentRec } from '../../lib/db/goal-entities.ts';
import { PRESETS, dayOf, type ExperimentResult } from '../../lib/experiments.ts';
import { ExperimentSheet } from './ExperimentSheet.tsx';
import { nameOf, toggleTick } from './actions.ts';
import { useExperiments, type ExperimentView } from './useExperiments.ts';
import './strings.ts';
import './experiments.css';

/** The result in plain words: one line per watched metric, then the honesty line. */
export function ResultLines({ result }: { result: ExperimentResult }) {
  const { t } = useTranslation();
  return (
    <div className="exp__result" data-testid="exp-result">
      <ul className="exp__lines">
        {result.metrics.map(({ metric, cmp }) => (
          <li key={metric} data-verdict={cmp.verdict} data-testid="exp-line">{t(`exp.verdict.${cmp.verdict}`, { m: t(`exp.metric.${metric}`), b: cmp.before?.toFixed(1), d: cmp.during?.toFixed(1) })}</li>
        ))}
      </ul>
      {result.lowAdherence && <p className="ui-muted exp__note">{t('exp.ticks', { n: result.ticked, days: result.days })}</p>}
      <p className="ui-muted exp__note">{t('exp.honest')}</p>
    </div>
  );
}

function ExperimentCard({ v, today, onEdit }: { v: ExperimentView; today: string; onEdit: (e: ExperimentRec) => void }) {
  const { t } = useTranslation();
  const { exp } = v;
  const name = nameOf(exp);
  const { day, of } = dayOf(exp, today);
  const done = v.ticks.includes(today);
  return (
    <Card className="ui-stack" data-testid="exp-card" data-state={v.finished ? 'finished' : 'running'}>
      <div className="exp__head">
        <h2 className="ui-card__title">{name}</h2>
        <span className="ui-muted exp__day" data-testid="exp-day">{v.finished ? t('exp.over') : t('exp.dayOf', { day, of })}</span>
        <button type="button" className="exp__edit" onClick={() => onEdit(exp)} aria-label={t('exp.edit', { name })} data-testid="exp-edit"><Pencil className="nav-icon" aria-hidden="true" /></button>
      </div>
      {v.finished && v.result ? <ResultLines result={v.result} /> : (
        <>
          <div className="exp__tick">
            <Tick id={`exp-${exp.id}`} label={t('exp.tickToday', { name })} checked={done} onChange={() => void toggleTick(exp.id, today)} data-testid="exp-tick" />
            <label htmlFor={`exp-${exp.id}`}>{t('exp.doneToday')}</label>
          </div>
          <span className="ui-progress" role="progressbar" aria-valuemin={0} aria-valuemax={of} aria-valuenow={day} aria-label={name}><span style={{ width: `${(day / of) * 100}%` }} /></span>
        </>
      )}
    </Card>
  );
}

/** Me > Experiments: "try X for N weeks". Running ones with a one-tap tick, finished ones with their before / during result, and the things to try. */
export default function ExperimentsPage() {
  const { t } = useTranslation();
  const { running, finished, today, loading } = useExperiments();
  const [open, setOpen] = useState<ExperimentRec | ExperimentPreset | null>(null);
  return (
    <>
      <SortableStack pageId="experiments" className="page-grid settings-grid settings-flow" testId="experiments-page" items={[
      ...[...running, ...finished].map((v) => ({ id: v.exp.id, node: <ExperimentCard v={v} today={today} onEdit={setOpen} /> })),
      ...(!loading ? [{ id: 'try', node: (
        <Card className="exp__try" data-testid="exp-presets">
          <h2 className="ui-card__title">{t('exp.try')}</h2>
          {PRESETS.map((p) => (
            <div key={p.key} className="exp__row" data-testid="exp-preset">
              <span className="exp__name"><b>{t(`exp.preset.${p.key}`)}</b><span className="ui-muted">{t('exp.weeks', { count: p.weeks })}</span></span>
              <Button size="sm" onClick={() => setOpen(p.key)} aria-label={t('exp.tryOne', { name: t(`exp.preset.${p.key}`) })} data-testid={`exp-try-${p.key}`}><Plus className="nav-icon" aria-hidden="true" />{t('exp.start')}</Button>
            </div>
          ))}
        </Card>) }] : []),
      ]} />
      <ExperimentSheet target={open} onClose={() => setOpen(null)} />
    </>
  );
}
