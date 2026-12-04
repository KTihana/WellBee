import { useTranslation } from 'react-i18next';
import { Clock, Leaf, TriangleAlert } from 'lucide-react';
import type { Fresh } from '../../lib/inventory/freshness.ts';
import './strings.ts';

const ICON = { fresh: Leaf, soon: Clock, today: TriangleAlert } as const;

/** Fresh / Use soon / Use today: an icon plus a word (never colour alone). Renders nothing without a date. */
export function FreshBadge({ state }: { state: Fresh }) {
  const { t } = useTranslation();
  if (state === 'none') return null;
  const Icon = ICON[state];
  return <span className={`fresh fresh--${state}`} data-testid="fresh-badge" data-state={state}><Icon className="nav-icon" aria-hidden="true" />{t(`inv.${state}`)}</span>;
}

/** "5 days left", "Tomorrow", "Last day", "3 weeks left". */
export function leftText(t: (k: string, o?: Record<string, unknown>) => string, days: number | null): string {
  if (days === null) return t('inv.noDate');
  if (days < 0) return t('inv.past');
  if (days === 0) return t('inv.last');
  if (days === 1) return t('inv.tomorrow');
  if (days <= 14) return t('inv.days', { count: days });
  if (days <= 60) return t('inv.weeks', { count: Math.round(days / 7) });
  return t('inv.months', { count: Math.round(days / 30) });
}
