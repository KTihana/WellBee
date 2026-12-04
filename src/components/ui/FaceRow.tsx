import type { CSSProperties, ReactNode } from 'react';

/** One row of icon buttons: a single tap logs; the chosen one fills black with its face in the mood colour and can be changed with another tap. */
export type Option = { id: string; icon: ReactNode; label: string; colour: string; ink: string; testId?: string };
export function FaceRow({ options, selected, onPick, label, className = '', disabled }: { options: Option[]; selected?: string; onPick: (id: string) => void; label: string; className?: string; disabled?: boolean }) {
  return (
    <div className={`emoji-row ${className}`.trim()} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" className="emoji-btn" aria-pressed={selected === o.id} disabled={disabled} aria-label={o.label} title={o.label} onClick={() => onPick(o.id)} data-testid={o.testId ?? `emoji-${o.id}`}
          style={{ '--mood': o.colour, '--mood-ink': o.ink } as CSSProperties}>
          <span className="emoji-btn__face" aria-hidden="true">{o.icon}</span>
          <span className="emoji-btn__label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
