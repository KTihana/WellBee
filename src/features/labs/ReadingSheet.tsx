import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, CloseButton, Disclosure, RemoveButton, Segmented, TimeField } from '../../components/ui';
import type { GlucoseContext, HomeReading } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { BP_LIMITS, GLUCOSE_CONTEXTS, SIMPLE, SUGAR_LIMITS, defaultContext, inRange, isSimple, ofKind, parseNum, pulseOf, type ReadingKind } from '../../lib/readings.ts';
import { dayKey } from '../water/water.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { nowTime, removeReading, saveReading, type ReadingData } from './readingActions.ts';
import './readingStrings.ts';
import '../health/strings.ts';

interface Props { open: boolean; onClose: () => void; kind: ReadingKind; /** edit this reading */ reading?: HomeReading; /** a new pulse reading starts as a resting one */ resting?: boolean; defaultDate?: string }

/** One compact sheet for a home reading of one kind (the card's + or the Add card picks it): numbers only, the time is now unless changed under "Date and time". */
export function ReadingSheet({ open, onClose, kind, reading, resting, defaultDate }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="reading-sheet-title">
      <Form key={`${kind}${reading?.id ?? 'new'}${resting ? 'r' : ''}${defaultDate ?? ''}`} onClose={onClose} start={kind} reading={reading} startResting={!!resting} defaultDate={defaultDate} />
    </Sheet>
  );
}

function Form({ onClose, start, reading, startResting, defaultDate }: { onClose: () => void; start: ReadingKind; reading?: HomeReading; startResting: boolean; defaultDate?: string }) {
  const { t } = useTranslation();
  const uid = useId();
  const all = useLog('homeReadings').items;
  const kind = reading?.kind ?? start;
  const [rest, setRest] = useState(reading ? !!reading.resting : startResting);
  const last = reading ? undefined : (kind === 'pulse' ? pulseOf(all, rest)[0] : ofKind(all, kind)[0]);
  const [sys, setSys] = useState(reading?.sys ? String(reading.sys) : '');
  const [dia, setDia] = useState(reading?.dia ? String(reading.dia) : '');
  const [pulse, setPulse] = useState(reading?.pulse ? String(reading.pulse) : '');
  const [mmol, setMmol] = useState(reading?.mmol ? String(reading.mmol) : '');
  const [val, setVal] = useState(reading?.value ? String(reading.value) : '');
  const [ctx, setCtx] = useState<GlucoseContext>(reading?.context ?? defaultContext(new Date().getHours()));
  const [date, setDate] = useState(reading?.date ?? defaultDate ?? dayKey());
  const [time, setTime] = useState(reading?.time ?? nowTime());
  const [more, setMore] = useState(!!defaultDate && defaultDate !== dayKey());
  const s = parseNum(sys), d = parseNum(dia), p = parseNum(pulse), m = parseNum(mmol), v = parseNum(val);
  const simple = isSimple(kind) ? SIMPLE[kind] : null;
  const ok = kind === 'bp' ? inRange(s, BP_LIMITS.sys) && inRange(d, BP_LIMITS.dia) && (pulse.trim() === '' || inRange(p, BP_LIMITS.pulse)) : kind === 'glucose' ? inRange(m, SUGAR_LIMITS) : !!simple && inRange(v, simple.limits);
  const ph = (n?: number) => (n ? String(n) : undefined);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const data: ReadingData = kind === 'bp' ? { kind, date, time, sys: Math.round(s!), dia: Math.round(d!), pulse: p ? Math.round(p) : undefined }
      : kind === 'glucose' ? { kind, date, time, mmol: Math.round(m! * 10) / 10, context: ctx }
        : { kind, date, time, value: Math.round(v! * 10 ** simple!.dp) / 10 ** simple!.dp, ...(kind === 'pulse' && rest ? { resting: true } : {}) };
    const done = await saveReading(data, reading);
    if (done) onClose();
  };
  const num = (id: string, label: string, value: string, set: (v: string) => void, placeholder?: string, auto = false, decimal = false) => (
    <div className="field">
      <label htmlFor={`${uid}-${id}`} className="field__label">{label}</label>
      <input id={`${uid}-${id}`} className="ui-input field__input" inputMode={decimal ? 'decimal' : 'numeric'} enterKeyHint={auto ? 'next' : 'done'} autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => set(e.target.value)} autoFocus={auto} data-autofocus={auto ? '' : undefined} data-testid={`reading-${id}`} />
    </div>
  );

  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="reading-sheet-title" className="ui-card__title">{reading ? t('readings.editTitle') : t(`readings.kind.${kind}`)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="ui-stack">
        {kind === 'bp' && (
          <>
            {num('sys', t('readings.sys'), sys, setSys, ph(last?.sys), true)}
            {num('dia', t('readings.dia'), dia, setDia, ph(last?.dia))}
            {num('pulse', t('readings.pulse'), pulse, setPulse, ph(last?.pulse))}
          </>
        )}
        {kind === 'glucose' && (
          <>
            {num('mmol', t('readings.mmol'), mmol, setMmol, ph(last?.mmol), true, true)}
            <div className="field">
              <span className="field__label">{t('readings.context.label')}</span>
              <Segmented<GlucoseContext> className="seg--2col" label={t('readings.context.label')} value={ctx} onChange={setCtx} testId="reading-context"
                options={GLUCOSE_CONTEXTS.map((c) => ({ value: c, label: t(`readings.context.${c}`), testId: `reading-ctx-${c}` }))} />
            </div>
          </>
        )}
        {kind === 'pulse' && (
          <div className="ui-chips"><Chip active={rest} onClick={() => setRest(!rest)} data-testid="reading-resting">{t('tracker.resting.toggle')}</Chip></div>
        )}
        {simple && num('value', `${t(`readings.kind.${kind}`)} (${simple.unit})`, val, setVal, ph(last?.value), true, simple.dp > 0)}
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="reading-more">{more ? t('readings.less') : t('readings.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor={`${uid}-date`} className="field__label">{t('readings.date')}</label>
            <input id={`${uid}-date`} type="date" className="ui-input field__input" value={date} max={dayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid="reading-date" />
          </div>
          <div className="field">
            <label htmlFor={`${uid}-time`} className="field__label">{t('readings.time')}</label>
            <TimeField id={`${uid}-time`} value={time} onChange={setTime} testId="reading-time" />
          </div>
        </div>
      )}
      <div className="sheet__actions">
        {reading && <RemoveButton onClick={() => { onClose(); void removeReading(reading); }} data-testid="reading-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="reading-save">{t('readings.save')}</Button>
      </div>
    </form>
  );
}
