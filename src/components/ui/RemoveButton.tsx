import type { ButtonHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';

/**
 * THE remove control of every detail / edit sheet (docs/ui-consistency.md "Delete: one pattern"): a small round `Trash2` icon button, flush left in
 * `.sheet__actions`, label "Remove" for screen readers. No confirm; the caller shows the "{{name}} removed" Undo toast.
 */
export function RemoveButton({ label, className = '', ...rest }: { label?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>) {
  const { t } = useTranslation();
  return <button type="button" {...rest} className={`icon-btn sheet__trash ${className}`.trim()} aria-label={label ?? t('food.remove')}><Trash2 className="nav-icon" aria-hidden="true" /></button>;
}
