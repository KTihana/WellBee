import type { InputHTMLAttributes } from 'react';
import { Check } from 'lucide-react';

/**
 * THE tick of the app: a round circle, black fill + white check when done, 26px circle inside a 44px tap area.
 * Never a square box. Two forms:
 * - `<Tick label checked onChange />` : a native checkbox input (pills, supplements, shopping list); `label` is the accessible name.
 * - `<TickMark />` : only the visual circle, for rows/buttons that already carry the state (aria-pressed / aria-checked / `.cal-occ--done`).
 */
interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> { label: string }

export function Tick({ label, className = '', ...rest }: Props) {
  return (
    <label className={`ui-check ${className}`}>
      <input type="checkbox" aria-label={label} className="ui-check__input" {...rest} />
      <TickMark />
    </label>
  );
}

export function TickMark() {
  return <span className="cal-occ__box ui-check__box" aria-hidden="true"><Check className="cal-occ__check" /></span>;
}
