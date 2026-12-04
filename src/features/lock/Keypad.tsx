import { useTranslation } from 'react-i18next';
import { MAX_PIN_LENGTH, MIN_PIN_LENGTH } from '../../lib/crypto/lock.ts';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  /** hide the dots row (when several keypads/inputs share a screen) */
  hideDots?: boolean;
}

/** Numeric keypad with a dots indicator. Also accepts a hardware keyboard (digits, Backspace, Enter). */
export function Keypad({ value, onChange, onSubmit, disabled, hideDots }: Props) {
  const { t } = useTranslation();
  const press = (d: string) => { if (!disabled && value.length < MAX_PIN_LENGTH) onChange(value + d); };
  const del = () => { if (!disabled) onChange(value.slice(0, -1)); };
  const canSubmit = !disabled && value.length >= MIN_PIN_LENGTH;
  return (
    <div
      className="keypad"
      tabIndex={0}
      onKeyDown={(e) => {
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') del();
        else if (e.key === 'Enter' && canSubmit) onSubmit();
      }}
    >
      {!hideDots && (
        <div className="keypad__dots" role="img" aria-label={t('lock.digits', { count: value.length })} data-testid="pin-dots">
          {Array.from({ length: Math.max(MIN_PIN_LENGTH, value.length) }, (_, i) => (
            <span key={i} className={i < value.length ? 'is-on' : ''} />
          ))}
        </div>
      )}
      <div className="keypad__grid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className="keypad__key" disabled={disabled} onClick={() => press(d)}>{d}</button>
        ))}
        <button type="button" className="keypad__key keypad__key--aux" disabled={disabled || !value} onClick={del} aria-label={t('lock.delete')}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 5H9l-6 7 6 7h12z" /><path d="M15 9.5l-4 5M11 9.5l4 5" />
          </svg>
        </button>
        <button type="button" className="keypad__key" disabled={disabled} onClick={() => press('0')}>0</button>
        <button type="button" className="keypad__key keypad__key--ok" disabled={!canSubmit} onClick={onSubmit}>{t('lock.ok')}</button>
      </div>
    </div>
  );
}
