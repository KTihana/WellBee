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

/** Format seconds as m:ss (or h:mm:ss when >= 1 h). */
export function formatDurationSec(sec: number | undefined): string {
  if (sec == null || !(sec > 0)) return '';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Parse "16:03" (m:ss), "1:05:30" (h:mm:ss), or plain minutes ("16", "16.5") into seconds. */
export function parseDurationSec(raw: string): number | undefined {
  const s = raw.trim().replace(',', '.');
  if (!s) return undefined;
  if (s.includes(':')) {
    const parts = s.split(':');
    if (parts.length === 2) {
      const m = Number(parts[0] || '0');
      const sec = Number(parts[1] || '0');
      if (!Number.isFinite(m) || !Number.isFinite(sec) || m < 0 || sec < 0 || sec >= 60) return undefined;
      const total = Math.round(m * 60 + sec);
      return total > 0 ? total : undefined;
    }
    if (parts.length === 3) {
      const h = Number(parts[0] || '0');
      const m = Number(parts[1] || '0');
      const sec = Number(parts[2] || '0');
      if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(sec) || h < 0 || m < 0 || m >= 60 || sec < 0 || sec >= 60) return undefined;
      const total = Math.round(h * 3600 + m * 60 + sec);
      return total > 0 ? total : undefined;
    }
    return undefined;
  }
  const mins = parseFloat(s);
  return Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : undefined;
}

/** Duration input that accepts m:ss (e.g. "16:03") or plain minutes ("16") and commits exact seconds. */
export function DurationBox({ label, seconds, onChange, testId, placeholder = '16:03' }: { label: string; seconds: number | undefined; onChange: (sec: number | undefined) => void; testId?: string; placeholder?: string }) {
  const id = useId();
  const [txt, setTxt] = useState(() => formatDurationSec(seconds));
  useEffect(() => {
    setTxt((cur) => (parseDurationSec(cur) === seconds ? cur : formatDurationSec(seconds)));
  }, [seconds]);
  return (
    <div className="fit-box">
      <label className="fit-box__label" htmlFor={id}>{label}</label>
      <input
        id={id}
        className="fit-box__input"
        type="text"
        inputMode="text"
        value={txt}
        placeholder={placeholder}
        data-testid={testId}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => {
          const parsed = parseDurationSec(txt);
          if (parsed != null) setTxt(formatDurationSec(parsed));
        }}
        onChange={(e) => {
          const raw = e.target.value;
          if (!/^[\d:.,]{0,8}$/.test(raw)) return;
          setTxt(raw);
          const parsed = parseDurationSec(raw);
          if (parsed != null || raw.trim() === '') onChange(parsed);
        }}
      />
    </div>
  );
}
