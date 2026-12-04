import type { ReactNode } from 'react';

interface Props { label: string; on: boolean; onToggle: () => void; icon?: ReactNode; disabled?: boolean; testId?: string }

/** The one on/off control: a quiet switch row ("On my calendar", "Remind me", "Vibrate"). Never a native checkbox. */
export function SwitchRow({ label, on, onToggle, icon, disabled, testId }: Props) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch-row" disabled={disabled} onClick={onToggle} data-testid={testId}>
      <span className="switch-row__label">{icon}{label}</span><span className="switch" aria-hidden="true">
        <span className="switch__knob"><svg viewBox="0 0 12 12" focusable="false"><path d="M2.5 6.3 5 8.8 9.5 3.6" fill="none" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      </span>
    </button>
  );
}
