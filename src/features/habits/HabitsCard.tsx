import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Chip, Disclosure } from '../../components/ui';
import type { HabitKind } from '../../lib/db/habit-entities.ts';
import { chipCount, entriesOn, HABIT_KINDS } from '../../lib/habits.ts';
import { useLog } from '../../lib/log';
import { DailyFoodsSettings } from '../nutrition/DailyFoodsSettings.tsx';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';
import { quickLog } from './actions.ts';
import { HabitSheet } from './HabitSheet.tsx';
import { useSettings } from '../../store/settings.ts';
import './strings.ts';
import './habits.css';

/**
 * Today: "Anything else today?" One row of chips. One tap logs it now with the usual choices; once it is logged, a tap opens the small sheet to
 * adjust, add another or remove. The count sits in a reserved slot, so a tap never changes the chip or the card size. Tag always opens its sheet.
 */
export function HabitsCard({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const hidden = useSettings((s) => s.hiddenSections.includes('habits'));
  const today = day ?? dayKeyOf(useNow());
  const { items } = useLog('habitLog');
  const [open, setOpen] = useState<HabitKind | null>(null);
  const [foodsOpen, setFoodsOpen] = useState(false);
  if (hidden) return null;
  const todays = entriesOn(items, today);
  const tap = (k: HabitKind) => {
    if (k === 'tag' || chipCount(k, todays) > 0) setOpen(k);
    else void quickLog(k, items, today);
  };
  return (
    <Card className="ui-stack habits" data-testid="habits-card">
      <div className="ui-card__title">{t('habits.title')}</div>
      <div className="ui-chips habits__chips" role="group" aria-label={t('habits.title')}>
        {HABIT_KINDS.map((k) => {
          const n = chipCount(k, todays);
          return (
            <Chip key={k} active={n > 0} onClick={() => tap(k)} className="habits__chip" data-testid={`habit-${k}`} data-count={n}>
              <span>{t(`habits.kind.${k}`)}</span><span className="habits__n" aria-hidden="true">{n > 0 ? n : ''}</span>
            </Chip>
          );
        })}
      </div>
      <Disclosure open={foodsOpen} onToggle={() => setFoodsOpen((v) => !v)} testId="habits-dailyfoods-toggle">
        {t('staples.settingsTitle')}
      </Disclosure>
      {foodsOpen && <DailyFoodsSettings embedded />}
      <HabitSheet kind={open} date={today} onClose={() => setOpen(null)} />
    </Card>
  );
}
