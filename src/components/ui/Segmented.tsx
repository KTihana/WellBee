export interface SegOption<T extends string> { value: T; label: string; testId?: string }
interface Props<T extends string> {
  options: readonly SegOption<T>[]; value: T; onChange: (v: T) => void;
  /** accessible name of the group */
  label?: string; labelledBy?: string; className?: string; testId?: string;
  /** answers shown but not yet available (muted, not focusable) */
  disabled?: boolean;
}

/** The one "pick one of a few" control (equal columns, selected = black). Chips are for multi-select only. */
export function Segmented<T extends string>({ options, value, onChange, label, labelledBy, className = '', testId, disabled }: Props<T>) {
  return (
    <div className={`seg ${className}`.trim()} role="group" aria-label={label} aria-labelledby={labelledBy} data-testid={testId}>
      {options.map((o) => (
        <button key={o.value} type="button" className={`seg__btn${o.value === value ? ' seg__btn--on' : ''}`} aria-pressed={o.value === value} disabled={disabled} tabIndex={disabled ? -1 : undefined} data-id={o.value} onClick={() => onChange(o.value)} data-testid={o.testId}>{o.label}</button>
      ))}
    </div>
  );
}
