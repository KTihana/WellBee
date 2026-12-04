import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import { useLog } from '../../lib/log';
import { dayKeyOf, dayTotals } from '../nutrition/diary.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useSectionOn } from '../../lib/sections.ts';
import './strings.ts';
import SummaryCard from '../nutrition/SummaryCard.tsx';

/** Collapsed "More today": the full nutrition bars (and later Daily Dozen, UV, streaks). Closed by default. */
export function MoreToday() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const profile = useProfile((s) => s.profile);
  const log = useLog('foodLog', { date: dayKeyOf() });
  const totals = useMemo(() => dayTotals(log.items), [log.items]);
  if (!useSectionOn('nutrition')) return null;
  return (
    <div className="more-today">
      <Disclosure className="more-today__toggle" open={open} onToggle={() => setOpen(!open)} testId="more-today-toggle">{t('today.more')}</Disclosure>
      {open && <SummaryCard totals={totals} weightKg={profile?.weightKg} ageYears={profile?.ageYears} editable={false} />}
    </div>
  );
}
