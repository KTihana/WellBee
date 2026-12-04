import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, CloseButton, RemoveButton } from '../../components/ui';
import type { ExperimentMetric, ExperimentPreset, ExperimentRec } from '../../lib/db/goal-entities.ts';
import { METRICS, WEEKS_OPTIONS, presetOf } from '../../lib/experiments.ts';
import { Choice } from '../calendar/ScheduleFields.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { nameOf, removeExperiment, saveExperiment, startExperiment, stopExperiment } from './actions.ts';
import './strings.ts';
import './experiments.css';

/** `target` = an existing experiment to edit, a preset key to start that one, null = closed. */
export function ExperimentSheet({ target, onClose }: { target: ExperimentRec | ExperimentPreset | null; onClose: () => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} labelledBy="exp-sheet-title">
      {target && <Form key={typeof target === 'string' ? target : target.id} target={target} onClose={onClose} />}
    </Sheet>
  );
}

function Form({ target, onClose }: { target: ExperimentRec | ExperimentPreset; onClose: () => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const exp = typeof target === 'string' ? null : target;
  const preset: ExperimentPreset = exp?.preset ?? (target as ExperimentPreset);
  const def = presetOf(preset);
  const [title, setTitle] = useState(exp?.title ?? '');
  const [weeks, setWeeks] = useState(exp?.weeks ?? def.weeks);
  const [watch, setWatch] = useState<ExperimentMetric[]>(exp?.watch ?? def.watch);
  const finished = !!exp?.stoppedOn;
  const custom = preset === 'custom';
  const valid = (!custom || !!title.trim()) && watch.length > 0;
  const toggle = (m: ExperimentMetric) => setWatch(watch.includes(m) ? watch.filter((x) => x !== m) : [...watch, m]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const body = { preset, title: custom ? title.trim() : undefined, weeks, watch: METRICS.filter((m) => watch.includes(m)) };
    const ok = exp ? !!(await saveExperiment(exp.id, body)) : !!(await startExperiment(body));
    if (ok) onClose();
  };
  const heading = nameOf({ preset, title });
  return (
    <form className="sheet__body" onSubmit={submit} data-testid="exp-form">
      <div className="sheet__head">
        <h2 id="exp-sheet-title" className="ui-card__title">{heading}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {custom && (
        <div className="field">
          <label htmlFor={`${uid}-n`} className="field__label">{t('exp.name')}</label>
          <input id={`${uid}-n`} className="ui-input field__input" value={title} placeholder={t('exp.namePh')} onChange={(e) => setTitle(e.target.value)} data-testid="exp-title" />
        </div>
      )}
      <div className="field">
        <span className="field__label">{t('exp.length')}</span>
        <Choice label={t('exp.length')} cols={3} options={WEEKS_OPTIONS.map((w) => ({ key: String(w), label: t('exp.weeks', { count: w }), on: weeks === w, onPick: () => setWeeks(w), testId: `exp-weeks-${w}` }))} />
      </div>
      <div className="field">
        <span className="field__label">{t('exp.watch')}</span>
        <div className="exp-chips" role="group" aria-label={t('exp.watch')}>
          {METRICS.map((m) => <Chip key={m} active={watch.includes(m)} onClick={() => toggle(m)} data-testid={`exp-watch-${m}`}>{t(`exp.metric.${m}`)}</Chip>)}
        </div>
      </div>
      {exp && !finished && <Button type="button" onClick={() => { onClose(); void stopExperiment(exp.id); }} data-testid="exp-stop">{t('exp.stop')}</Button>}
      <div className="sheet__actions">
        {exp && <RemoveButton onClick={() => { onClose(); void removeExperiment(exp); }} data-testid="exp-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!valid} data-testid="exp-save">{exp ? t('exp.save') : t('exp.start')}</Button>
      </div>
    </form>
  );
}
