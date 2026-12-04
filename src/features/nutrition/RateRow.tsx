import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui';
import { weightPoints } from '../../lib/fitness.ts';
import { useLog, useToast } from '../../lib/log';
import { useSettings } from '../../store/settings';
import { useProfile } from '../setup/profileStore.ts';
import { dayKeyOf } from './diary.ts';
import { fmtKcal } from './calorieStrings.ts';
import { proteinGoalApplies } from './targets.ts';
import type { CalorieBudget } from './calorieGoal.ts';
import { adjustedGoal, weightRate } from './weightRate.ts';
import './foodFitStrings.ts';

const SEEN_KEY = 'wb.rateAdjusted';
const QUIET_DAYS = 14;
/** One adjust per two weeks: the trend needs time to answer the last change. */
const recentlyAdjusted = (today: string): boolean => {
  try { const d = localStorage.getItem(SEEN_KEY); return !!d && (Date.parse(today) - Date.parse(d)) / 864e5 < QUIET_DAYS; } catch { return false; }
};

/** A quiet line under the goal: the weekly trend from Body weight, and one gentle one-tap goal change when it is fast or stalled. Fat loss only, never in pregnancy. */
export function RateRow({ budget }: { budget: CalorieBudget }) {
  const { t, i18n } = useTranslation();
  const goals = useProfile((s) => s.profile?.goals);
  const pregnant = useSettings((s) => s.pregnancy) !== 'off';
  const body = useLog('bodyLog');
  const [applied, setApplied] = useState<number | null>(null);
  const today = dayKeyOf();
  const rate = useMemo(() => weightRate(weightPoints(body.items), today), [body.items, today]);
  if (!goals?.includes('fatLoss') || pregnant || !rate || !proteinGoalApplies(goals, pregnant)) return null;
  const next = applied == null && !recentlyAdjusted(today) ? adjustedGoal(budget.base, rate.flag, Math.max(budget.suggestion.bmr ?? 0, 1200)) : null;
  const rateText = new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(rate.kgPerWeek).replace('-', '−');
  const apply = () => {
    if (next == null) return;
    const prev = useSettings.getState().calorieGoal;
    useSettings.getState().setCalorieGoal(next);
    try { localStorage.setItem(SEEN_KEY, today); } catch { /* the offer may come back sooner */ }
    setApplied(next);
    useToast.getState().show(t('food.rate.set', { kcal: fmtKcal(next) }), {
      expiresAt: Date.now() + 6000,
      undo: async () => { useSettings.getState().setCalorieGoal(prev); try { localStorage.removeItem(SEEN_KEY); } catch { /* ignore */ } setApplied(null); return true; },
    });
  };
  return (
    <div className="rate" data-testid="rate-row" data-flag={rate.flag ?? undefined}>
      <p className="ui-muted rate__line">{rate.kgPerWeek === 0 ? t('food.rate.steady') : t('food.rate.line', { rate: rateText })}</p>
      {next != null && rate.flag && (
        <div className="rate__offer">
          <p className="ui-muted">{t(`food.rate.${rate.flag}`)}</p>
          <Button size="sm" onClick={apply} data-testid="rate-adjust">{t(rate.flag === 'fast' ? 'food.rate.up' : 'food.rate.down', { n: 100 })}</Button>
        </div>
      )}
    </div>
  );
}
