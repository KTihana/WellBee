import { useEffect, useState } from 'react';

/** Number input that keeps what is being typed ("40." stays "40.") and commits valid numbers; the unit sits inside the box. */
export function NumField({ value, onChange, unit, label, decimal, testId }: { value: number | undefined; onChange: (v: number | undefined) => void; unit: string; label: string; decimal?: boolean; testId?: string }) {
  const [txt, setTxt] = useState(value == null ? '' : String(value));
  useEffect(() => { setTxt((t) => (Number(t) === value || (t === '' && value == null) ? t : value == null ? '' : String(value))); }, [value]);
  return (
    <label className="live-field">
      <input type="text" inputMode={decimal ? 'decimal' : 'numeric'} aria-label={label} value={txt} data-testid={testId}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const raw = e.target.value.replace(',', '.');
          if (!/^\d{0,4}\.?\d{0,2}$/.test(raw)) return;
          setTxt(raw);
          const n = parseFloat(raw);
          onChange(Number.isFinite(n) ? (decimal ? n : Math.round(n)) : undefined);
        }} />
      <span className="live-field__unit" aria-hidden="true">{unit}</span>
    </label>
  );
}
