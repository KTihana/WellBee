import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, X } from 'lucide-react';
import { Card } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { computeActiveRipples } from '../../lib/ripples/rules.ts';
import { clearRippleTimer, getActiveTimers, minutesLeft, RIPPLE_TIMER_EVENT, type RippleTimer } from '../../lib/ripples/timers.ts';
import '../../lib/ripples/strings.ts';
import { entryMinutes, nightOn } from '../../lib/sleep.ts';
import { dayTotals } from '../nutrition/diary.ts';
import { mergeSupplementNutrients } from '../nutrition/supplementNutrients.ts';
import { useStack } from '../supplements/hooks.ts';
import { useCycle } from '../cycle/store.ts';
import { useSkin } from '../skincare/hooks.ts';
import { inDowntime } from '../../lib/skin/treatments.ts';
import './ripples.css';

export function RipplesCard({ day }: { day: DateKey }) {
  const { t } = useTranslation();
  const food = useLog('foodLog', { date: day });
  const water = useLog('waterLog', { date: day });
  const sleep = useLog('sleepLog', { date: day });
  const suppStack = useStack(day);
  const { status: cycleStatus } = useCycle();
  const skin = useSkin();

  const [timers, setTimers] = useState<RippleTimer[]>(() => getActiveTimers());
  useEffect(() => {
    const sync = () => setTimers(getActiveTimers());
    window.addEventListener(RIPPLE_TIMER_EVENT, sync);
    const id = window.setInterval(sync, 30_000);
    return () => {
      window.removeEventListener(RIPPLE_TIMER_EVENT, sync);
      window.clearInterval(id);
    };
  }, []);

  const takenSupps = useMemo(
    () => suppStack.groups.flatMap((g) => g.rows).filter((r) => r.taken).map((r) => r.s),
    [suppStack.groups],
  );

  const combinedTotals = useMemo(() => {
    const base = dayTotals(food.items);
    const fattyMeal = (base.totals.fat ?? 0) >= 8;
    return mergeSupplementNutrients(base, takenSupps, { fattyMeal }).totals;
  }, [food.items, takenSupps]);

  const waterMl = useMemo(() => water.items.reduce((sum, w) => sum + w.ml, 0), [water.items]);

  const sleepMinutes = useMemo(() => {
    const n = nightOn(sleep.items as SleepEntry[], day);
    return n ? entryMinutes(n) : undefined;
  }, [sleep.items, day]);

  const cyclePhase = cycleStatus.kind === 'on' ? 'menstrual' : undefined;
  const microneedlingRecovery = inDowntime(skin.treatments, day);

  const timerByKind = useMemo(() => new Map(timers.map((tm) => [tm.kind, minutesLeft(tm)])), [timers]);

  const ripples = useMemo(() => computeActiveRipples({
    todayFoods: food.items,
    takenSuppsToday: takenSupps,
    combinedTotals,
    waterMl,
    sleepMinutes,
    cyclePhase,
    microneedlingRecovery,
    activeTimerKinds: timers.map((tm) => tm.kind),
  }), [food.items, takenSupps, combinedTotals, waterMl, sleepMinutes, cyclePhase, microneedlingRecovery, timers]);

  if (!ripples.length) return null;

  return (
    <Card className="ripples" data-testid="ripples-card">
      <div className="ripples__head">
        <div className="ui-card__title" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Sparkles className="nav-icon" aria-hidden="true" />
          <span>{t('ripples.title')}</span>
        </div>
        <span className="ui-muted" style={{ fontSize: 'var(--text-xs)' }}>{t('ripples.sub')}</span>
      </div>
      <div className="ripples__list">
        {ripples.map((r) => {
          const m = r.timerKind ? timerByKind.get(r.timerKind) : undefined;
          const params = m != null ? { ...(r.params ?? {}), m } : (r.params ?? {});
          return (
            <div key={r.id} className="ripples__row" data-severity={r.severity} data-testid={`ripple-${r.id}`}>
              <span className="ripples__text">{t(r.key, params) as string}</span>
              {r.timerKind && (
                <button
                  type="button"
                  className="ripples__dismiss"
                  aria-label={t('ripples.clear')}
                  onClick={() => clearRippleTimer(r.timerKind!)}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
