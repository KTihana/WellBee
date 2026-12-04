import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Mic, Square } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { HelpedAsk } from './CareCards.tsx';
import { logCreate, UNDO_MS, useLog, useToast } from '../../lib/log';
import { appendDictation } from '../../lib/speech/text.ts';
import { useDictation } from '../sleep/useDictation.ts';
import '../sleep/dreamStrings.ts';
import { latestMoodEntry } from '../calendar/moodDay.ts';
import { dayKey, timeKey } from '../water/water.ts';
import './strings.ts';
import './careStrings.ts';

/**
 * "What's on your mind?": one calm text area. Nothing is saved until she taps Save (not everything belongs in the journal).
 * The draft lives in memory only: never in IndexedDB, localStorage or a backup, and it is gone when she leaves the tab (no warning).
 * Save = a journal entry (stamped with the day's mood if she has answered it), "Saved to journal" with Undo, the box clears.
 * "Let it go" clears the box and stores nothing; Undo brings the text back for a few seconds.
 */
export function VentCard({ now, date }: { now: Date; date?: string }) {
  const { t } = useTranslation();
  const today = date ?? dayKey(now);
  const mood = useLog('moodLog', { date: today });
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false); // after Save: "Did it help?" takes the place of the two buttons, same size
  const empty = !text.trim();
  const dictation = useDictation((piece) => {
    setText((cur) => appendDictation(cur, piece));
    setAsking(false);
  });

  const save = async () => {
    const v = text.trim();
    if (!v) return;
    const mk = latestMoodEntry(mood.items, today)?.mood;
    const r = await logCreate('ventLog', { date: today, time: timeKey(new Date()), text: v, ...(mk ? { mood: mk } : {}) }, t('mind.vent.savedToast'));
    if (r) { setText(''); setAsking(true); }
  };
  const letGo = () => {
    const old = text;
    if (!old.trim()) return;
    setText('');
    useToast.getState().show(t('mind.vent.letGoToast'), { expiresAt: Date.now() + UNDO_MS, undo: async () => { setText((cur) => cur || old); return true; } });
  };

  return (
    <Card className="mind-vent" data-testid="mind-vent">
      <div className="mind-vent__head">
        <h2 className="ui-card__title"><label htmlFor="mind-vent-text">{t('mind.vent.title')}</label></h2>
        <div className="mind-vent__tools">
          <button
            type="button"
            className="icon-btn"
            aria-pressed={dictation.listening}
            aria-label={dictation.listening ? t('sleep.voice.stop') : t('sleep.voice.mic')}
            onClick={() => void dictation.toggle()}
            data-testid="vent-mic"
          >
            {dictation.listening ? <Square className="nav-icon" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
          </button>
          <a href="#/mind/journal" className="mind-vent__link" data-testid="vent-journal-link">
            <BookOpen className="nav-icon" aria-hidden="true" />
            <span>{t('mind.journal.title')}</span>
          </a>
        </div>
      </div>
      <textarea id="mind-vent-text" className="ui-input mind-vent__text" rows={6} placeholder={asking ? t('care.helped.ph') : t('mind.vent.ph')} value={text} onChange={(e) => { setText(e.target.value); setAsking(false); }} data-testid="vent-text" />
      {asking && empty
        ? <HelpedAsk what="vent" onDone={() => setAsking(false)} className="mind-vent__ask" />
        : (
          <div className="mind-vent__actions">
            <Button variant="primary" disabled={empty} onClick={() => void save()} data-testid="vent-save">{t('mind.vent.save')}</Button>
            <Button disabled={empty} onClick={letGo} data-testid="vent-letgo">{t('mind.vent.letGo')}</Button>
          </div>)}
    </Card>
  );
}
