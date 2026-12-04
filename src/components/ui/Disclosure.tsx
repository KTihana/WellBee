import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface Props { open: boolean; onToggle: () => void; children: ReactNode; className?: string; testId?: string; label?: string }

/** "More" / "Why?" / "Nutrients": quiet text button with a chevron that turns when open. The one disclosure control. */
export function Disclosure({ open, onToggle, children, className = '', testId, label }: Props) {
  return (
    <button type="button" className={`sheet__more ${className}`.trim()} aria-expanded={open} aria-label={label} onClick={onToggle} data-testid={testId}>
      {children}<ChevronDown className="sheet__chev" aria-hidden="true" />
    </button>
  );
}
