import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useSectionOn } from '../../lib/sections.ts';
import { Clock } from 'lucide-react';
import { useLog } from '../../lib/log';
import { daysLeft, nudgeItems } from '../../lib/inventory/freshness.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import { itemLabel } from '../../lib/inventory/names.ts';
import './strings.ts';

/**
 * Today: one quiet line, "Use tofu today", only while something goes off today or tomorrow (items already past their date count as today).
 * Self-contained (renders the line or null); the Today page places it in its notes slot. Links to Nutrition > Inventory.
 */
export function UseSoonNote() {
  const { t } = useTranslation();
  const nutritionOn = useSectionOn('nutrition');
  const inv = useLog('inventory');
  const now = useNow();
  const today = dayKeyOf(now);
  const line = useMemo(() => {
    const due = nudgeItems(inv.items, today);
    if (!due.length) return null;
    const first = due.filter((i) => (daysLeft(i.expiry, today) ?? 9) <= 0);
    const list = first.length ? first : due;
    const names = list.slice(0, 2).map((i) => itemLabel(i.name).toLowerCase()).join(', ') + (list.length > 2 ? ` +${list.length - 2}` : '');
    return t('inv.soonLine', { names, when: t(first.length ? 'inv.whenToday' : 'inv.whenTomorrow') });
  }, [inv.items, today, t]);
  if (!nutritionOn || !line) return null;
  return (
    <Link to="/nutrition/inventory" className="usenote" data-testid="use-soon-note" aria-label={`${line}. ${t('inv.nudgeTo')}`}>
      <Clock className="nav-icon" aria-hidden="true" /><span>{line}</span>
    </Link>
  );
}
