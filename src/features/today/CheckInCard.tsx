import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Wind } from 'lucide-react';
import { Card, SeeLink, Segmented } from '../../components/ui';
import { FaceRow } from '../../components/ui/FaceRow.tsx';
import { SLEEP_ICONS } from '../../components/ui/FaceIcons.tsx';
import type { MoodEntry } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { entryMinutes, nightsOf } from '../../lib/sleep.ts';
import { latestMoodEntry } from '../calendar/moodDay.ts';
import { dayOf, STRESS_NUDGE_FROM } from '../calm/nudge.ts';
import { saveHandledDay } from '../calm/prefs.ts';
import { useCalmUi } from '../calm/ui.ts';
import { useSuggestion } from '../calm/useSuggestion.ts';
import { lenText } from '../sleep/format.ts';
import { dayKey } from '../water/water.ts';
import { dreamAnswer } from './checkinLogic.ts';
import { clearDreamDismissed, dreamWriteLink, readDreamDismissed, writeDreamDismissed } from './dreamPromptLogic.ts';
import { MoodPicker } from './MoodPicker.tsx';
import { isLowMood, SLEEP_SCALE } from './scales.ts';
import { StressRow } from './StressRow.tsx';
import { calendarMoodLink } from './moodLinks.ts';
import { useMoodPatterns } from './useMoodPatterns.ts';
import '../sleep/strings.ts';
import './strings.ts';
import './stressStrings.ts';

/**
 * Two Today cards with a FIXED layout. FeelingCard: mood faces, then the stress faces (same size, disabled until a mood is logged). LastNightCard: sleep faces and Dreamt? Yes/No.
 * Answering only changes the selected state in place: the cards never grow, shrink or animate, so nothing moves under her finger.
 * The breathe offer (low mood or stress 3+) sits in the Stress label row, trimmed into the same height.
 */
export function FeelingCard({ now, date, onSuggest, extra }: { now: Date; date?: string; onSuggest?: (showing: boolean) => void; /** more labelled rows inside the same card (Mind > Today: energy, company, cycle mood) */ extra?: ReactNode | ((stress: ReactNode) => ReactNode) }) {
  const { t } = useTranslation();
  const calm = useCalmUi((s) => s.show);
  const suggestion = useSuggestion();
  const today = date ?? dayKey(now);
  const mood = useLog('moodLog', { date: today });
  const patterns = useMoodPatterns().length > 0;
  const [picked, setPicked] = useState<string | null>(null); // the offer follows a tap made now, not an old entry
  const [stress, setStress] = useState(0);

  const entry = latestMoodEntry(mood.items, today);
  const suggest = !!entry && ((!!picked && isLowMood(picked)) || stress >= STRESS_NUDGE_FROM);
  useEffect(() => { onSuggest?.(suggest); }, [suggest, onSuggest]);
  const updateStress = (patch: Partial<MoodEntry>, message: string) => { if (entry) void mood.update(entry.id, patch, message).then((ok) => { if (ok && 'stressLevel' in patch) setStress(patch.stressLevel ?? 0); }); };

  const stressBlock = (
    <div className="checkin-card__block" data-testid="checkin-stress">
      <div className="checkin-card__head">
        <div className="ui-card__title">{t('today.stress.title')}</div>
        <button type="button" className="ui-btn checkin-card__link" style={suggest ? undefined : { visibility: 'hidden' }} tabIndex={suggest ? undefined : -1} aria-hidden={suggest ? undefined : true} onClick={() => { saveHandledDay(dayOf(new Date())); calm(suggestion.kind, suggestion.pattern); }} data-testid="mood-breathe-start">{t('today.mood.start')}<Wind className="nav-icon" aria-hidden="true" /></button>
      </div>
      <StressRow entry={entry} update={updateStress} bare />
    </div>
  );

  return (
    <Card className="checkin checkin-card" data-testid="checkin">
      <div className="checkin-card__block" data-testid="checkin-mood">
        <div className="checkin-card__head">
          <div className="ui-card__title">{t('today.mood.title')}</div>
          <SeeLink to={calendarMoodLink('month', today)} className="checkin-card__link" data-testid="mood-see-calendar">{t(patterns ? 'moodPatterns.link' : 'today.mood.seeCalendar')}</SeeLink>
        </div>
        <MoodPicker date={today} now={now} compact noStress onPick={setPicked} />
      </div>
      {typeof extra === 'function' ? extra(stressBlock) : (
        <>
          {stressBlock}
          {extra}
        </>
      )}
    </Card>
  );
}

/** Last night's sleep faces and the Dreamt? answer, in their own card. */
export function LastNightCard({ now, date }: { now: Date; date?: string }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const today = date ?? dayKey(now);
  const sleep = useLog('sleepLog', { date: today });
  const dreams = useLog('dreams', { date: today });
  const [dismissed, setDismissed] = useState(readDreamDismissed);
  const night = nightsOf(sleep.items)[0];
  const mins = night ? entryMinutes(night) : undefined;
  const level = (v: number) => t(`today.sleep.level.${SLEEP_SCALE[v - 1].key}`);
  const pickSleep = (id: string) => {
    const q = Number(id) as 1 | 2 | 3 | 4 | 5;
    if (night) { if (night.quality !== q) void sleep.update(night.id, { quality: q }, t('today.sleep.updateMsg', { level: level(q) })); return; }
    void sleep.create({ date: today, quality: q }, t('today.sleep.saveMsg', { level: level(q) }));
  };

  const dream = dreamAnswer(dreams.items.some((d) => d.date === today && !d.deletedAt), dismissed === today);
  const pickDream = (v: 'yes' | 'no' | '') => {
    if (v === 'yes') { nav(dreamWriteLink(today)); return; }
    if (dismissed === today) { clearDreamDismissed(); setDismissed(null); } else { writeDreamDismissed(today); setDismissed(today); }
  };

  return (
    <Card className="checkin checkin-card" data-testid="checkin-last-night">
      <div className="checkin-card__block" data-testid="checkin-sleep">
        <div className="checkin-card__head">
          <div className="ui-card__title">{t('today.checkin.lastNight')}{mins != null && <span className="checkin-card__value" data-testid="checkin-sleep-len"> {lenText(t, mins)}</span>}</div>
          <SeeLink to="/sleep" className="checkin-card__link" data-testid="sleep-open">{t('today.checkin.details')}</SeeLink>
        </div>
        <FaceRow className="emoji-row--compact" label={t('today.sleep.title')} selected={night?.quality ? String(night.quality) : undefined} onPick={pickSleep}
          options={SLEEP_SCALE.map((s, i) => { const Icon = SLEEP_ICONS[i]; return { id: String(s.value), icon: <Icon />, label: level(s.value), colour: s.colour, ink: s.ink }; })} />
      </div>
      <div className="checkin-card__dream" data-testid="checkin-dream">
        <div className="ui-card__title">{t('today.checkin.dreamt')}</div>
        <Segmented className="checkin-card__seg" label={t('today.checkin.dreamt')} value={dream} onChange={pickDream}
          options={[{ value: 'yes', label: t('today.dream.yes'), testId: 'dream-prompt-yes' }, { value: 'no', label: t('today.dream.no'), testId: 'dream-prompt-no' }]} />
      </div>
    </Card>
  );
}
