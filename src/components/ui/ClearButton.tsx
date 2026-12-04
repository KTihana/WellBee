import { X } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

/** The one "clear this field" X (search boxes): borderless, 44px tap, 16px glyph. */
export function ClearButton({ className = '', type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`ui-clear ${className}`.trim()} {...rest}><X className="nav-icon ui-clear__x" aria-hidden="true" /></button>;
}
