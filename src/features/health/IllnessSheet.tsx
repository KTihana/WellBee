import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, RemoveButton, Segmented } from '../../components/ui';
import type { IllnessEntry } from '../../lib/db/health-entities.ts';
import { useLog } from '../../lib/log';
import { parseNum } from '../../lib/readings.ts';
import { ILLNESS_TYPES, tempOf } from '../../lib/symptoms.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { nowTime, removeHealth, saveIllness } from './actions.ts';
import './strings.ts';
import './health.css';

/** "I'm ill today": the type (one tap) and an optional temperature, which is saved as a normal temperature reading. */
export function IllnessSheet({ open, onClose, entry, defaultDate }: { open: boolean; onClose: () => void; entry?: IllnessEntry; defaultDate?: string }) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="ill-sheet-title">
      <Form key={entry?.id ?? defaultDate ?? 'new'} onClose={onClose} entry={entry} defaultDate={defaultDate} />
    </Sheet>
  );
}

function Form({ onClose, entry, defaultDate }: { onClose: () => void; entry?: IllnessEntry; defaultDate?: string }) {
  const { t } = useTranslation();
  const uid = useId();
  const readings = useLog('homeReadings').items;
  const was = entry ? tempOf(entry, readings) : undefined;
  const [type, setType] = useState(entry?.type ?? 'cold');
  const [date, setDate] = useState(entry?.date ?? defaultDate ?? dayKey());
  const [temp, setTemp] = useState(was ? String(was) : '');
  const v = parseNum(temp);
  const ok = temp.trim() === '' || (v !== null && v >= 30 && v <= 43);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    await saveIllness({ type, date, time: entry?.time ?? nowTime(), ...(v ? { temp: Math.round(v * 10) / 10 } : {}) }, entry);
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="ill-sheet">
      <div className="sheet__head">
        <h2 id="ill-sheet-title" className="ui-card__title">{t('tracker.ill.sheet')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <span className="field__label">{t('tracker.ill.type')}</span>
        <Segmented className="seg--2col" label={t('tracker.ill.type')} value={type} onChange={setType} options={ILLNESS_TYPES.map((x) => ({ value: x, label: t(`tracker.ill.${x}`), testId: `ill-type-${x}` }))} />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-c`} className="field__label">{t('tracker.ill.temp')}</label>
        <input id={`${uid}-c`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={temp} onChange={(e) => setTemp(e.target.value)} placeholder="37,0" data-testid="ill-temp" />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-d`} className="field__label">{t('tracker.sx.day')}</label>
        <input id={`${uid}-d`} type="date" className="ui-input field__input" value={date} max={dayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid="ill-date" />
      </div>
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeHealth(entry, t('tracker.ill.removed')); }} data-testid="ill-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="ill-save">{t('tracker.sx.save')}</Button>
      </div>
    </form>
  );
}
