import { useEffect, useId, useState } from 'react';

/** Number box with its label above it (Sets, Reps, kg, Rest s). Keeps what is being typed ("40." stays) and commits valid numbers; empty = no value. */
export function NumBox({ label, value, onChange, decimal, testId, placeholder }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; decimal?: boolean; testId?: string; placeholder?: string }) {
  const id = useId();
  const [txt, setTxt] = useState(value == null ? '' : String(value));
  useEffect(() => { setTxt((t) => (Number(t) === value || (t === '' && value == null) ? t : value == null ? '' : String(value))); }, [value]);
  return (
    <div className="fit-box">
      <label className="fit-box__label" htmlFor={id}>{label}</label>
      <input id={id} className="fit-box__input" type="text" inputMode={decimal ? 'decimal' : 'numeric'} value={txt} placeholder={placeholder} data-testid={testId}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const raw = e.target.value.replace(',', '.');
          if (!/^\d{0,4}\.?\d{0,2}$/.test(raw)) return;
          setTxt(raw);
          const n = parseFloat(raw);
          onChange(Number.isFinite(n) && n > 0 ? (decimal ? n : Math.round(n)) : undefined);
        }} />
    </div>
  );
}
