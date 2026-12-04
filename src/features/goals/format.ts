import type { TFunction } from 'i18next';
import i18n from '../../i18n';
import type { GoalKind, GoalMilestone, UserGoal } from '../../lib/db/goal-entities.ts';
import { lenText } from '../sleep/format.ts';
import '../sleep/strings.ts';
import './strings.ts';

/** "68 kg", "8,000 a day", "3 a week", "7 h 30 min". */
export function valueText(t: TFunction, kind: GoalKind, v: number): string {
  if (kind === 'sleep') return lenText(t, v);
  if (kind === 'custom') return String(v);
  return t(`goals.unit.${kind}`, { n: kind === 'steps' ? v.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-US') : v });
}
/** The goal's name: her own words, or "Weight 68 kg". */
export function goalName(t: TFunction, g: Pick<UserGoal, 'kind' | 'title' | 'target'>): string {
  if (g.kind === 'custom') return g.title || t('goals.kind.custom');
  return g.target != null ? t(`goals.named.${g.kind}`, { v: valueText(t, g.kind, g.target) }) : t(`goals.kind.${g.kind}`);
}
export const milestoneText = (t: TFunction, kind: GoalKind, m: GoalMilestone): string => (m.value != null ? valueText(t, kind, m.value) : m.label || t('goals.milestone'));
