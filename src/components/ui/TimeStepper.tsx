import { useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TimeField } from './TimeField.tsx';
import { stepTime } from './timeText.ts';
import './timeStrings.ts';

interface Props {
  /** "HH:MM" (24 h). */
  value: string;
  onChange: (v: string) => void;
  /** Accessible name of the time ("Bed", "Woke up"). */
  label: string;
  step?: number;
  testId?: string;
}

const FIRST_REPEAT_MS = 420, REPEAT_MS = 90;

/** The one control for adjusting a time: -/+ in 15-minute steps (hold to repeat), and the middle is a box to type the exact time. */
export function TimeStepper({ value, onChange, label, step = 15, testId }: Props) {
  const { t } = useTranslation();
  const cur = useRef(value);
  cur.current = value;
  const cb = useRef(onChange);
  cb.current = onChange;
  const timers = useRef<{ t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval> }>({});
  const stop = () => { clearTimeout(timers.current.t); clearInterval(timers.current.i); timers.current = {}; };
  useEffect(() => stop, []);
  const bump = (dir: 1 | -1) => { const n = stepTime(cur.current, dir, step); cur.current = n; cb.current(n); };
  // pointerdown first finishes any typing (blur), so that blur cannot undo the step
  const press = (dir: 1 | -1) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button > 0) return; stop(); (document.activeElement as HTMLElement | null)?.blur(); bump(dir); timers.current.t = setTimeout(() => { timers.current.i = setInterval(() => bump(dir), REPEAT_MS); }, FIRST_REPEAT_MS); },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) bump(dir); }, // keyboard: Enter / Space
  });
  return (
    <div className="time-stepper" role="group" aria-label={label} data-testid={testId}>
      <button type="button" className="icon-btn" aria-label={t('timeField.earlier', { label, min: step })} {...press(-1)} data-testid="time-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
      <TimeField value={value} onChange={onChange} label={label} className="time-stepper__box" onNext={() => (document.activeElement as HTMLElement | null)?.blur()} testId="time-input" />
      <button type="button" className="icon-btn" aria-label={t('timeField.later', { label, min: step })} {...press(1)} data-testid="time-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
    </div>
  );
}
