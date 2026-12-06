import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DaySwitcher, SectionHeader, SortableStack } from '../../components/ui';
import { dateEyebrow } from '../../pages/Placeholder';
import { addDays } from '../../lib/recurrence.ts';
import { dayKey } from '../water/water.ts';
import { useCycle } from '../cycle/store.ts';
import { PhaseTip } from '../cycle/PhaseTip.tsx';
import { InsightsCard } from './InsightsCard.tsx';
import { DreamBook } from './DreamBook.tsx';
import { useLog } from '../../lib/log';
import { useProfile } from '../setup/profileStore.ts';
import { useSleepLog, useSleepWindow } from './hooks.ts';
import { NightCard } from './NightCard.tsx';
import { StatsCard } from './StatsCard.tsx';
import { WeekChart } from './WeekChart.tsx';
import { WindDownCard } from './WindDownCard.tsx';
import { WindowCard } from './WindowCard.tsx';
import { CircadianCard } from './CircadianCard.tsx';
import './strings.ts';

const WIDE = '(min-width: 900px)';
/** True on the two-column (desktop) layout; the phone keeps the one-column order. */
function useWide() {
  const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    on();
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

/**
 * Sleep. Phone order: night, week, dream, rest and rhythm, window, wind-down. Desktop: two columns of near-equal height, so the
 * short wind-down card moves up under the week chart (left column) and the dream diary and window card fill the right one.
 * Extension points: Health Connect (APK) writes SleepEntry rows with the same fields; dream diary / insights (phase B) hang off DreamBook.
 */
export default function SleepPage() {
  const { t, i18n } = useTranslation();
  const today = dayKey();
  const [day, setDay] = useState(today);
  const { items, loading: l1 } = useSleepLog();
  // the readers the cards use (nights, dreams, meals, mood, workouts, periods): the page draws once they all have their data
  const loading = [l1, useLog('dreams').loading, useLog('foodLog').loading, useLog('moodLog').loading, useLog('workouts').loading, useLog('periods').loading, !useCycle().loaded].some(Boolean);
  const profileLoaded = useProfile((st) => st.loaded);
  const { window: win, usual } = useSleepWindow();
  const winEnd = day >= addDays(today, -6) ? today : day; // chart and stats share one 7-night window
  const wide = useWide();
  return (
    <>
      <SectionHeader eyebrow={dateEyebrow(i18n.language)} title={t('nav.sleep')} />
      <div className="sleep" data-testid="sleep-page">
        <DaySwitcher className="day-switcher--sleep" day={day} today={today} onChange={setDay} data-testid="sleep-day" />
        {/* nothing is drawn until the nights and the profile are loaded: no empty state that is then replaced by the real text */}
        {!loading && profileLoaded && (
          <SortableStack pageId="sleep" className="sleep__cols" items={[
            { id: 'night', node: <NightCard day={day} today={today} entries={items} usual={usual} /> },
            { id: 'circadian', node: <CircadianCard day={day} entries={items} caffeineCutoff={win.caffeine.time} /> },
            { id: 'week', node: <WeekChart end={winEnd} /* stay put while she taps a bar of this week */ selected={day} entries={items} usual={usual} onPick={setDay} /> },
            // desktop: wind-down sits in the left column after the week chart (columns are filled in this order)
            ...(wide ? [{ id: 'winddown', node: <WindDownCard /> }] : []),
            { id: 'dreams', node: <DreamBook day={day} today={today} onDay={setDay} /> },
            { id: 'stats', node: <StatsCard end={winEnd} entries={items} /> },
            { id: 'tip', node: <PhaseTip tab="sleep" className="sleep-tip" /> },
            { id: 'window', node: <WindowCard win={win} usual={usual} /> },
            ...(wide ? [] : [{ id: 'winddown', node: <WindDownCard /> }]),
            { id: 'insights', node: <InsightsCard /> },
          ]} />
        )}
      </div>
    </>
  );
}
