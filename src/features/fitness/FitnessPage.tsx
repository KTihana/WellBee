import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import { DaySwitcher, SectionHeader, SortableStack, SubTabs } from '../../components/ui';
import { useDnaProfile } from '../../lib/dna/useDnaProfile.ts';
import { useSettings } from '../../store/settings';
import { useProfile } from '../setup/profileStore.ts';
import { BodyTab } from './BodyTab.tsx';
import { ProgressTab } from './ProgressTab.tsx';
import { TodayTab } from './TodayTab.tsx';
import { useFitnessData } from './hooks.ts';
import { useFitPrefs } from './prefs.ts';
import { RecordsCard } from './RecordsCard.tsx';
import { PlanTab } from './PlanTab.tsx';
import { RoutinesTab } from './RoutinesTab.tsx';
import { seedFitness } from './seed.ts';
import { StrengthCard } from './StrengthCard.tsx';
import { useFitDna } from './TipsCard.tsx';
import { RecentCard, StreakCard } from './WeekCard.tsx';
import './strings.ts';
import './fitplan.css';

type Tab = 'today' | 'plan' | 'routines' | 'progress' | 'body';
export const TABS = ['today', 'plan', 'routines', 'progress', 'body'] as const;
/** The first Fitness tabs (and old links) keep working. */
const OLD: Record<string, Tab> = { overview: 'today', photos: 'body' };

/** First open: make the ready routines once the profile and DNA are known (no questions). */
function useSeed(loading: boolean) {
  const seeded = useFitPrefs((s) => s.seeded);
  const profile = useProfile((s) => s.profile); const loaded = useProfile((s) => s.loaded);
  const dnaState = useDnaProfile();
  const dna = useFitDna();
  const pregnant = useSettings((s) => s.pregnancy) === 'pregnant';
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(id); }, []);
  const ready = loaded && !loading && (dnaState.status !== 'loading' || waited);
  useEffect(() => {
    if (seeded || !ready) return;
    void seedFitness({ have: profile?.equipment, place: profile?.trainingPlace, dna, pregnant });
  }, [seeded, ready, profile, dna, pregnant]);
}

/**
 * Fitness (#/fitness/today | plan | progress | photos | body): the same pill sub-tabs as Nutrition, phone and desktop. Each piece of info or control appears once per tab.
 * Today = next workout + one Start (+ DNA tips); Plan = New routine, the week at a glance and every routine; Progress = strength, records, this week, recent, steps;
 * Body = optional measurements over time and the progress photos. Wide screens put the cards of a tab in two columns with the same gap.
 */
export default function FitnessPage() {
  const { t } = useTranslation();
  const { tab } = useParams();
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const data = useFitnessData();
  useSeed(data.loading);
  const todayKey = data.today;
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const [day, setDayState] = useState(validDay ?? todayKey);
  const setDay = (nextDay: string) => {
    setDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };

  if (tab && OLD[tab]) return <Navigate to={{ pathname: `/fitness/${OLD[tab]}`, search }} replace />;
  if (!TABS.includes(tab as Tab)) return <Navigate to={{ pathname: '/fitness/today', search }} replace />;
  const cur = tab as Tab;
  return (
    <>
      <SectionHeader eyebrow={t('nav.fitness')} title={t(`fit.tabs.${cur}`)} />
      <SubTabs label={t('nav.fitness')}>
        {TABS.map((s) => <NavLink key={s} to={{ pathname: `/fitness/${s}`, search }} className="ui-chip">{t(`fit.tabs.${s}`)}</NavLink>)}
      </SubTabs>
      {(cur === 'today' || cur === 'body') && (
        <DaySwitcher day={day} today={todayKey} onChange={setDay} data-testid="fitness-day" />
      )}
      {!data.loading && (
        <div className="fit-page" data-testid="fitness-page" data-tab={cur}>
          {cur === 'today' && <TodayTab data={data} day={day} />}
          {cur === 'plan' && <PlanTab data={data} />}
          {cur === 'routines' && <RoutinesTab data={data} />}
          {cur === 'progress' && <ProgressTab data={data} day={day} />}
          {cur === 'body' && <BodyTab day={day} />}
        </div>
      )}
    </>
  );
}
