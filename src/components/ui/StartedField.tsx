import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MONTHS, validStartWhen, type StartWhen } from '../../lib/approxDate.ts';
import { Chip } from './Chip';
import './startStrings.ts';

type Mode = 'today' | 'date' | 'month' | 'year' | 'ago' | 'long';
const MODES: readonly Mode[] = ['today', 'date', 'month', 'year', 'ago', 'long'];

function modeOf(v: StartWhen | undefined, today: string): Mode | null {
  if (!v) return null;
  if (v.kind === 'date') return v.date === today ? 'today' : 'date';
  return v.kind;
}

interface Props {
  value: StartWhen | undefined; onChange: (v: StartWhen | undefined) => void;
  /** YYYY-MM-DD */
  today: string;
  label?: string; testId?: string;
}

/**
 * "Started": one row of chips (Today, Pick date, Month, Year, Years ago, For years) and, under it, the one small control of the chosen mode in a
 * row of fixed height, so choosing never moves anything. Tap the chosen chip again to clear. The one start-date control of the whole app.
 */
export function StartedField({ value, onChange, today, label, testId = 'started' }: Props) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const [mode, setMode] = useState<Mode | null>(() => modeOf(value, today));
  const [yearText, setYearText] = useState(() => (value?.kind === 'year' || value?.kind === 'month' ? String(value.y) : ''));
  const [agoText, setAgoText] = useState(() => (value?.kind === 'ago' ? String(value.years) : ''));
  const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  const pick = (m: Mode) => {
    if (m === mode) { setMode(null); onChange(undefined); return; }
    setMode(m);
    if (m === 'today') onChange({ kind: 'date', date: today });
    else if (m === 'date') onChange(value?.kind === 'date' ? value : { kind: 'date', date: today });
    else if (m === 'month') { const y = value?.kind === 'month' ? value.y : ty; setYearText(String(y)); onChange({ kind: 'month', y, m: value?.kind === 'month' ? value.m : tm }); }
    else if (m === 'year') { const y = value?.kind === 'year' ? value.y : ty; setYearText(String(y)); onChange({ kind: 'year', y }); }
    else if (m === 'ago') { const years = value?.kind === 'ago' ? value.years : 2; setAgoText(String(years)); onChange({ kind: 'ago', years }); }
    else onChange({ kind: 'long' });
  };
  const commit = (v: StartWhen) => { if (validStartWhen(v) && !(v.kind !== 'ago' && v.kind !== 'long' && 'y' in v && v.y > ty)) onChange(v); };
  const monthNames = MONTHS[i18n.language === 'hr' ? 'hr' : 'en'];
  const ctl = 'ui-input field__input started__input';
  return (
    <div className="field started" data-testid={testId}>
      <span className="field__label" id={`${uid}-l`}>{label ?? t('startWhen.label')}</span>
      <div className="ui-chips" role="group" aria-labelledby={`${uid}-l`}>
        {MODES.map((m) => <Chip key={m} active={mode === m} onClick={() => pick(m)} data-testid={`${testId}-${m}`}>{t(`startWhen.${m}`)}</Chip>)}
      </div>
      {(mode === 'date' || mode === 'month' || mode === 'year' || mode === 'ago') && (
        <div className="started__row">
          {mode === 'date' && value?.kind === 'date' && (
            <input type="date" className={ctl} aria-label={t('startWhen.date')} value={value.date} max={today} onChange={(e) => e.target.value && commit({ kind: 'date', date: e.target.value })} data-testid={`${testId}-date-input`} />
          )}
          {mode === 'month' && value?.kind === 'month' && (
            <>
              <select className={ctl} aria-label={t('startWhen.monthOf')} value={value.m} onChange={(e) => commit({ kind: 'month', y: value.y, m: Number(e.target.value) })} data-testid={`${testId}-month-input`}>
                {monthNames.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
              </select>
              <input className={ctl} inputMode="numeric" maxLength={4} aria-label={t('startWhen.yearOf')} value={yearText} onChange={(e) => { const x = e.target.value.replace(/\D/g, '').slice(0, 4); setYearText(x); if (x.length === 4) commit({ kind: 'month', y: Number(x), m: value.m }); }} data-testid={`${testId}-year-input`} />
            </>
          )}
          {mode === 'year' && value?.kind === 'year' && (
            <input className={ctl} inputMode="numeric" maxLength={4} aria-label={t('startWhen.yearOf')} value={yearText} onChange={(e) => { const x = e.target.value.replace(/\D/g, '').slice(0, 4); setYearText(x); if (x.length === 4) commit({ kind: 'year', y: Number(x) }); }} data-testid={`${testId}-year-input`} />
          )}
          {mode === 'ago' && value?.kind === 'ago' && (
            <>
              <input className={ctl} type="number" inputMode="numeric" min={1} max={80} aria-label={t('startWhen.ago')} value={agoText} onChange={(e) => { setAgoText(e.target.value); const n = Number(e.target.value); if (Number.isInteger(n)) commit({ kind: 'ago', years: n }); }} data-testid={`${testId}-ago-input`} />
              <span className="ui-muted started__unit">{t('startWhen.years')}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
