import { useEffect, useState, type InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Maximum digits after the decimal separator (default 1). */
  decimals?: number;
  /** Allow zero (default false, positive numbers only). */
  allowZero?: boolean;
}

const fmt = (v: number | undefined) => (v == null || !Number.isFinite(v) ? '' : String(v));

/**
 * Locale-friendly decimal input that preserves trailing `.` / `,` while typing
 * (e.g. typing `68,4` or `68.4` never strips the separator mid-keystroke).
 */
export function DecimalInput({ value, onChange, decimals = 2, allowZero = false, className = 'ui-input', onFocus, onBlur, ...rest }: Props) {
  const [text, setText] = useState(() => fmt(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(fmt(value));
  }, [value, focused]);

  const pattern = new RegExp(`^\\d{0,4}([.,]\\d{0,${decimals}})?$`);

  const handleChange = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, '');
    if (!pattern.test(cleaned)) return;
    setText(cleaned);
    if (!cleaned) {
      onChange(undefined);
      return;
    }
    const n = Number(cleaned.replace(',', '.'));
    if (Number.isFinite(n) && (allowZero ? n >= 0 : n > 0)) {
      onChange(n);
    }
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      className={className}
      value={text}
      onFocus={(e) => { setFocused(true); onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); setText(fmt(value)); onBlur?.(e); }}
      onChange={(e) => handleChange(e.target.value)}
    />
  );
}
