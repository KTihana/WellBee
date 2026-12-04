import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button } from '../../components/ui';
import { useLog } from '../../lib/log';
import { useItemsToday } from '../calendar';
import { useLive } from '../live/session.ts';
import { lateLutealOn, stressOn } from '../../lib/mood-insights.ts';
import { isLowMood } from '../today/scales.ts';
import { useProfile } from '../setup/profileStore.ts';
import { dayKey } from '../water/water.ts';
import { dayOf, LOW_MOODS, nudgeReason, type NudgeReason } from './nudge.ts';
import { loadHandledDay, saveHandledDay } from './prefs.ts';
import { useCalmUi } from './ui.ts';
import { useSuggestion } from './useSuggestion.ts';
import { useSectionOn } from '../../lib/sections.ts';
import './strings.ts';

/** Dev only: `?nudge=mood|stress|luteal|bedtime|busy` forces the card (screenshots). */
const forced = (): NudgeReason | undefined => (import.meta.env.DEV ? (/[?&]nudge=(mood|stress|luteal|bedtime|busy)/.exec(location.href)?.[1] as NudgeReason | undefined) : undefined);

/** What today's check-ins say: a low mood this evening, the strongest stress, and a low mood in the late luteal days. Reads moodLog and periods. */
function useToday() {
  const cycleOn = useSectionOn('cycle');
  const today = dayKey();
  const { items } = useLog('moodLog', { date: today });
  const periods = useLog('periods').items;
  const live = items.filter((m) => !m.deletedAt);
  const lowMoodEvening = live.some((m) => isLowMood(m.mood) && (m.time ? Number(m.time.slice(0, 2)) >= 17 : new Date().getHours() >= 17));
  const lutealLowMood = cycleOn && live.some((m) => isLowMood(m.mood)) && lateLutealOn(periods, today) === true;
  return { lowMoodEvening, stress: stressOn(items, today), lutealLowMood };
}

/** "Take a minute to breathe?" Small, dismissible, at most once a day, never nags: Not now (or Start) hides it for today. */
export function CalmNudge({ skipMood }: { skipMood?: boolean } = {}) {
  const { t } = useTranslation();
  const profile = useProfile((s) => s.profile);
  const { lowMoodEvening, stress, lutealLowMood } = useToday();
  const suggestion = useSuggestion();
  const liveWorkout = useLive((st) => Object.values(st.sessions).some((x) => !x.finished));
  const itemsToday = useItemsToday().length;
  const [handled, setHandled] = useState<string | null>(loadHandledDay);
  const [now, setNow] = useState(() => new Date());
  const show = useCalmUi((s) => s.show);
  const sleepOn = useSectionOn('sleep');
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(id); }, []);
  const reason = (handled === dayOf(new Date()) ? undefined : forced()) ?? nudgeReason({ now, bedTime: profile?.bedTime ?? '23:00', lowMoodEvening: lowMoodEvening && !skipMood, stress: skipMood ? 0 : stress, lutealLowMood: lutealLowMood && !skipMood, liveWorkout, itemsToday, sleepHidden: !sleepOn, handledDay: handled });
  // Start / Not now must not collapse the card: keep the reason we showed (buttons greyed out); it is gone on the next visit.
  const kept = useRef(reason);
  if (reason) kept.current = reason;
  const shown = reason ?? kept.current;
  if (!shown) return null;
  const answered = !reason;
  const hide = () => { const d = dayOf(new Date()); saveHandledDay(d); setHandled(d); };
  return (
    <Card className="span-2 calm-nudge" data-testid="calm-nudge">
      <div className="calm-nudge__text">
        <div className="ui-card__title">{t('calm.nudge.title')}</div>
        <p className="ui-muted">{t(`calm.nudge.${shown}`)}</p>
        {suggestion.personal && <p className="ui-muted" data-testid="calm-nudge-helped">{t('calm.nudge.helped', { name: suggestion.kind === 'breathing' ? t(`calm.pattern.${suggestion.pattern}`) : t(`calm.kind.${suggestion.kind}`) })}</p>}
      </div>
      <div className="calm-nudge__actions">
        <Button variant="primary" disabled={answered} onClick={() => { hide(); show(suggestion.kind, suggestion.pattern); }}>{t('calm.nudge.start')}</Button>
        <Button disabled={answered} onClick={hide}>{t('calm.nudge.dismiss')}</Button>
      </div>
    </Card>
  );
}
