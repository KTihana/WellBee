import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, MessageSquareText, Mic, Square, Trash2 } from 'lucide-react';
import { Button, Card, CloseButton } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { HelpedAsk } from './CareCards.tsx';
import { logCreate, logRemove, logUpdate, UNDO_MS, useLog, useToast } from '../../lib/log';
import { appendDictation } from '../../lib/speech/text.ts';
import { useDictation } from '../sleep/useDictation.ts';
import '../sleep/dreamStrings.ts';
import { latestMoodEntry } from '../calendar/moodDay.ts';
import { dayKey, timeKey } from '../water/water.ts';
import './strings.ts';
import './careStrings.ts';

/**
 * "What's on your mind?": one calm text area with voice dictation.
 * Save stores a private vent (`kind: 'vent'`) kept separate from Journal pages and viewable in the Vents sheet.
 * "Let it go" clears the box and stores nothing; Undo brings the text back for a few seconds.
 */
export function VentCard({ now, date }: { now: Date; date?: string }) {
  const { t, i18n } = useTranslation();
  const today = date ?? dayKey(now);
  const mood = useLog('moodLog', { date: today });
  const ventLog = useLog('ventLog');
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const [ventsOpen, setVentsOpen] = useState(false);
  const empty = !text.trim();
  const dictation = useDictation((piece) => {
    setText((cur) => appendDictation(cur, piece));
    setAsking(false);
  });

  const savedVents = useMemo(
    () => ventLog.items
      .filter((e) => !e.deletedAt && e.kind === 'vent')
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)),
    [ventLog.items],
  );

  const save = async () => {
    const v = text.trim();
    if (!v) return;
    const mk = latestMoodEntry(mood.items, today)?.mood;
    const r = await logCreate('ventLog', { date: today, time: timeKey(new Date()), kind: 'vent', text: v, ...(mk ? { mood: mk } : {}) }, t('mind.vent.savedToast'));
    if (r) { setText(''); setAsking(true); }
  };
  const letGo = () => {
    const old = text;
    if (!old.trim()) return;
    setText('');
    useToast.getState().show(t('mind.vent.letGoToast'), { expiresAt: Date.now() + UNDO_MS, undo: async () => { setText((cur) => cur || old); return true; } });
  };
  const fmtDate = (d: string) => new Intl.DateTimeFormat(i18n.language.startsWith('hr') ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${d}T12:00:00`));

  return (
    <Card className="mind-vent" data-testid="mind-vent">
      <div className="mind-vent__head">
        <h2 className="ui-card__title"><label htmlFor="mind-vent-text">{t('mind.vent.title')}</label></h2>
        <div className="mind-vent__tools">
          <button
            type="button"
            className="mind-vent__btn mind-vent__btn--icon"
            aria-pressed={dictation.listening}
            aria-label={dictation.listening ? t('sleep.voice.stop') : t('sleep.voice.mic')}
            onClick={() => void dictation.toggle()}
            data-testid="vent-mic"
          >
            {dictation.listening ? <Square className="nav-icon" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="mind-vent__btn"
            onClick={() => setVentsOpen(true)}
            data-testid="vent-history-btn"
          >
            <MessageSquareText className="nav-icon" aria-hidden="true" />
            <span>{savedVents.length ? `${t('mind.vent.ventsBtn')} (${savedVents.length})` : t('mind.vent.ventsBtn')}</span>
          </button>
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

      <Sheet open={ventsOpen} onClose={() => setVentsOpen(false)} labelledBy="mind-vents-title">
        <div className="sheet__body ui-stack" data-testid="mind-vents-sheet">
          <div className="sheet__head">
            <h2 id="mind-vents-title" className="ui-card__title">{t('mind.vent.ventsTitle')}</h2>
            <CloseButton onClick={() => setVentsOpen(false)} />
          </div>
          {savedVents.length === 0 ? (
            <p className="ui-muted">{t('mind.vent.ventsEmpty')}</p>
          ) : (
            <ul className="mind-vents__list">
              {savedVents.map((v) => (
                <li key={v.id} className="mind-vents__item">
                  <div className="mind-vents__meta">
                    <span className="ui-muted">{fmtDate(v.date)} · {v.time}</span>
                    <div className="mind-vents__acts">
                      <button
                        type="button"
                        className="mind-vents__act"
                        onClick={() => void logUpdate('ventLog', v.id, { kind: 'journal' }, t('mind.vent.movedToast'))}
                        title={t('mind.vent.toJournal')}
                        aria-label={t('mind.vent.toJournal')}
                      >
                        <BookOpen className="nav-icon" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="mind-vents__act"
                        onClick={() => void logRemove('ventLog', v.id, t('mind.vent.deletedToast'))}
                        aria-label={t('mind.journal.remove')}
                      >
                        <Trash2 className="nav-icon" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="mind-vents__text">{v.text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </Card>
  );
}
