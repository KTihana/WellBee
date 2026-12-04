import { Minus, Plus } from 'lucide-react';

/** The shared "− value +" control: round icon buttons either side of a value shown as text (e.g. "2 capsules"). Nothing around it changes size when it is tapped. */
export function Stepper({ value, label, min = 0, max = 99, onChange, minusLabel, plusLabel, testId }: {
  value: number; label: string; min?: number; max?: number; onChange: (n: number) => void; minusLabel: string; plusLabel: string; testId?: string;
}) {
  return (
    <div className="ui-stepper" data-testid={testId}>
      <button type="button" className="icon-btn" aria-label={minusLabel} disabled={value <= min} onClick={() => onChange(value - 1)} data-testid={testId && `${testId}-minus`}><Minus className="nav-icon" aria-hidden="true" /></button>
      <span className="ui-stepper__n" data-testid={testId && `${testId}-n`} data-value={value} aria-live="polite">{label}</span>
      <button type="button" className="icon-btn" aria-label={plusLabel} disabled={value >= max} onClick={() => onChange(value + 1)} data-testid={testId && `${testId}-plus`}><Plus className="nav-icon" aria-hidden="true" /></button>
    </div>
  );
}
