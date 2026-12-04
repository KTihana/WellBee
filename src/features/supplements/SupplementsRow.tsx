import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ChevronRight, Pill } from 'lucide-react';
import { useStack } from './hooks.ts';
import './strings.ts';

/**
 * Today: one quiet line, "Supplements 1/3 ›", linking to Nutrition > Supplements. Self-contained (renders the line or null while there is nothing in the stack);
 * the Today page places it in its notes slot, like UseSoonNote.
 */
export function SupplementsRow() {
  const { t } = useTranslation();
  const { done, total } = useStack();
  if (!total) return null;
  const line = `${t('supp.row')} ${t('supp.progress', { done, total })}`;
  return (
    <Link to="/nutrition/supplements" className="usenote supp-note" data-testid="supp-note" aria-label={`${line}. ${t('supp.rowOpen')}`}>
      <Pill className="nav-icon" aria-hidden="true" /><span>{line}</span><ChevronRight className="nav-icon supp-note__go" aria-hidden="true" />
    </Link>
  );
}
