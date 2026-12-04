import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, ProgressRing } from '../../components/ui';
import { useLog } from '../../lib/log';
import { useCyclePhase } from '../../lib/theme';
import { dayKeyOf, dayTotals } from '../nutrition/diary.ts';
import { useSettings } from '../../store/settings';
import { macroTargets } from '../nutrition/targets.ts';
import { useCalorieBudget } from '../nutrition/useCalorieBudget.ts';
import { fmtKcal } from '../nutrition/calorieStrings.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useSectionOn } from '../../lib/sections.ts';
import './strings.ts';
import '../nutrition/strings.ts';

/**
 * Today's summary: kcal left (compact outlined ring) and protein left. Cycle phase only when cycle data exists.
 * Movement is left out on purpose until steps/workouts exist: no empty widgets.
 */
export function TodaySummary({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const targetDay = day ?? dayKeyOf();
  const profile = useProfile((s) => s.profile);
  const phase = useCyclePhase(targetDay);
  const cycleOn = useSectionOn('cycle');
  const nutritionOn = useSectionOn('nutrition');
  const log = useLog('foodLog', { date: targetDay });
  const totals = useMemo(() => dayTotals(log.items), [log.items]);
  const budget = useCalorieBudget(targetDay, profile?.ageYears);
  const macroPref = useSettings((s) => s.macroPref);
  const pregnant = useSettings((s) => s.pregnancy) !== 'off';
  const macros = useMemo(() => macroTargets({ ageYears: profile?.ageYears, weightKg: profile?.weightKg, kcal: budget.total, macroPref, goals: profile?.goals, pregnant }), [profile?.ageYears, profile?.weightKg, profile?.goals, budget.total, macroPref, pregnant]);
  const eaten = Math.round(totals.entries ? totals.totals.kcal ?? 0 : 0);
  const protein = Math.round(totals.entries ? totals.totals.protein ?? 0 : 0);
  const left = macros.kcal - eaten;
  const proteinLeft = macros.proteinG != null ? macros.proteinG - protein : null;
  const badge = cycleOn && phase && (
    <div className="phase-badge" data-testid="phase-badge">
      <span className="phase-badge__dot" data-cyc={phase.phase} aria-hidden="true" />
      <span className="phase-badge__text">{t(`cycle.${phase.phase}`)} · {t('cycle.day', { n: phase.day })}</span>
    </div>
  );
  if (!nutritionOn) return badge ? <Card variant="hero" className="today-summary" data-testid="today-summary"><div className="today-summary__text">{badge}</div></Card> : null; // no kcal when Nutrition is off
  return (
    <Card variant="hero" className="today-summary" data-testid="today-summary">
      <ProgressRing value={eaten} max={macros.kcal} size={88} stroke={9} outlined>{Math.abs(left)}</ProgressRing>
      <div className="today-summary__text">
        <div className="today-summary__big" data-testid="kcal-left">{left >= 0 ? t('today.kcalLeft') : t('today.kcalOver')}</div>
        <div className="today-summary__line" data-testid="protein-line">
          {t('today.protein')}: {proteinLeft == null ? t('today.proteinSoFar', { g: protein }) : proteinLeft > 0 ? t('today.proteinLeft', { g: proteinLeft }) : t('today.proteinDone')}
        </div>
        {budget.bonus > 0 && <div className="today-summary__line" data-testid="kcal-bonus">{t('cal.bonus', { base: fmtKcal(budget.base), bonus: fmtKcal(budget.bonus) })}</div>}
        {badge}
      </div>
    </Card>
  );
}
