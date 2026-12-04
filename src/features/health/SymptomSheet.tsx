import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, CloseButton, Disclosure, RemoveButton, Segmented, TimeField } from '../../components/ui';
import type { SymptomEntry, SymptomDuration } from '../../lib/db/health-entities.ts';
import { BODY_AREAS, DURATIONS, SEVERITIES, SYMPTOMS, TRIGGERS } from '../../lib/symptoms.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { addSymptom, nowTime, removeHealth, updateHealth } from './actions.ts';
import './strings.ts';
import './health.css';

interface Props { open: boolean; onClose: () => void; entry?: SymptomEntry; /** symptom to preselect (a repeat of an earlier one) */ preset?: string; defaultDate?: string }

/** One sheet for a symptom: what and how strong up front (two taps and Save); where, when, how long, trigger and note behind "More". */
export function SymptomSheet({ open, onClose, entry, preset, defaultDate }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="symptom-sheet-title">
      <Form key={entry?.id ?? preset ?? defaultDate ?? 'new'} onClose={onClose} entry={entry} preset={preset} defaultDate={defaultDate} />
    </Sheet>
  );
}

const toggle = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

function Form({ onClose, entry, preset, defaultDate }: Omit<Props, 'open'>) {
  const { t } = useTranslation();
  const uid = useId();
  const [symptom, setSymptom] = useState(entry?.symptom ?? preset ?? '');
  const [other, setOther] = useState(entry?.other ?? '');
  const [sev, setSev] = useState(entry?.severity ?? 5);
  const [areas, setAreas] = useState<string[]>(entry?.areas ?? []);
  const [duration, setDuration] = useState<SymptomDuration | ''>(entry?.duration ?? '');
  const [triggers, setTriggers] = useState<string[]>(entry?.triggers ?? []);
  const [note, setNote] = useState(entry?.note ?? '');
  const [date, setDate] = useState(entry?.date ?? defaultDate ?? dayKey());
  const [time, setTime] = useState(entry?.time ?? nowTime());
  const [more, setMore] = useState(!!entry || (!!defaultDate && defaultDate !== dayKey()));
  const ok = !!symptom && (symptom !== 'other' || other.trim() !== '');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const data = {
      symptom, severity: sev, date, time,
      other: symptom === 'other' ? other.trim() : undefined,
      areas: areas.length ? areas : undefined, duration: duration || undefined,
      triggers: triggers.length ? triggers : undefined, note: note.trim() || undefined,
    };
    if (entry) await updateHealth(entry.id, data);
    else await addSymptom({ kind: 'symptom', ...data } as never);
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="symptom-sheet">
      <div className="sheet__head">
        <h2 id="symptom-sheet-title" className="ui-card__title">{t('tracker.sx.sheet')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <span className="field__label">{t('tracker.sx.which')}</span>
        <div className="ui-chips" role="group" aria-label={t('tracker.sx.which')}>
          {SYMPTOMS.map((s) => <Chip key={s} active={symptom === s} onClick={() => setSymptom(s)} data-testid={`symptom-${s}`}>{t(`tracker.symptom.${s}`)}</Chip>)}
        </div>
      </div>
      {symptom === 'other' && (
        <div className="field">
          <label htmlFor={`${uid}-o`} className="field__label">{t('tracker.sx.otherName')}</label>
          <input id={`${uid}-o`} className="ui-input field__input" value={other} onChange={(e) => setOther(e.target.value)} autoComplete="off" data-testid="symptom-other" />
        </div>
      )}
      <div className="field">
        <span className="field__label">{t('tracker.sx.severity')}</span>
        <Segmented className="seg--sev" label={t('tracker.sx.severity')} value={String(sev)} onChange={(v) => setSev(Number(v))} testId="symptom-severity"
          options={SEVERITIES.map((n) => ({ value: String(n), label: String(n), testId: `symptom-sev-${n}` }))} />
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="symptom-more">{more ? t('tracker.sx.less') : t('tracker.sx.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <span className="field__label">{t('tracker.sx.area')}</span>
            <div className="ui-chips" role="group" aria-label={t('tracker.sx.area')}>
              {BODY_AREAS.map((a) => <Chip key={a} active={areas.includes(a)} onClick={() => setAreas(toggle(areas, a))} data-testid={`symptom-area-${a}`}>{t(`tracker.area.${a}`)}</Chip>)}
            </div>
          </div>
          <div className="field">
            <span className="field__label">{t('tracker.sx.started')}</span>
            <div className="health-when">
              <input type="date" className="ui-input field__input" aria-label={t('tracker.sx.day')} value={date} max={dayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid="symptom-date" />
              <TimeField id={`${uid}-t`} value={time} onChange={setTime} testId="symptom-time" />
            </div>
          </div>
          <div className="field">
            <span className="field__label">{t('tracker.sx.duration')}</span>
            <Segmented<SymptomDuration | ''> className="seg--2col" label={t('tracker.sx.duration')} value={duration} onChange={(v) => setDuration(v === duration ? '' : v)}
              options={DURATIONS.map((d) => ({ value: d, label: t(`tracker.dur.${d}`), testId: `symptom-dur-${d}` }))} />
          </div>
          <div className="field">
            <span className="field__label">{t('tracker.sx.trigger')}</span>
            <div className="ui-chips" role="group" aria-label={t('tracker.sx.trigger')}>
              {TRIGGERS.map((x) => <Chip key={x} active={triggers.includes(x)} onClick={() => setTriggers(toggle(triggers, x))} data-testid={`symptom-trigger-${x}`}>{t(`tracker.trigger.${x}`)}</Chip>)}
            </div>
            <input className="ui-input field__input" aria-label={t('tracker.sx.note')} placeholder={t('tracker.sx.note')} value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" data-testid="symptom-note" />
          </div>
        </div>
      )}
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeHealth(entry, t('tracker.sx.removed')); }} data-testid="symptom-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="symptom-save">{t('tracker.sx.save')}</Button>
      </div>
    </form>
  );
}
