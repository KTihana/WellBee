import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { BRUSH_SECONDS, QUADRANTS, quadrantAt } from '../../lib/teeth.ts';
import './strings.ts';
import './teeth.css';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The 2-minute brush timer: one tap to start, four 30-second cues (upper right, upper left, lower left, lower right), no sound. When it runs out `onDone` ticks the brush step with the seconds. */
export function TimerSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (seconds: number) => void }) {
  return <Sheet open={open} onClose={onClose} labelledBy="teeth-timer-title">{open && <Body onClose={onClose} onDone={onDone} />}</Sheet>;
}

function Body({ onClose, onDone }: { onClose: () => void; onDone: (seconds: number) => void }) {
  const { t } = useTranslation();
  const [ms, setMs] = useState(0);
  const [running, setRunning] = useState(false);
  const base = useRef({ at: 0, ms: 0 });
  const done = ms >= BRUSH_SECONDS * 1000;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setMs(Math.min(BRUSH_SECONDS * 1000, base.current.ms + Date.now() - base.current.at)), 200);
    return () => window.clearInterval(id);
  }, [running]);
  const fired = useRef(false);
  useEffect(() => { if (done && !fired.current) { fired.current = true; setRunning(false); onDone(BRUSH_SECONDS); } }, [done, onDone]);
  const start = () => { base.current = { at: Date.now(), ms }; setRunning(true); };
  const pause = () => { setRunning(false); };
  const reset = () => { fired.current = false; setRunning(false); setMs(0); };
  const secs = Math.floor(ms / 1000);
  const q = quadrantAt(secs);
  return (
    <div className="sheet__body teeth-timer" data-testid="teeth-timer">
      <div className="sheet__head">
        <h2 id="teeth-timer-title" className="ui-card__title">{t('teeth.timer.title')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="teeth-timer__clock" role="timer" aria-label={t('teeth.timer.left', { n: BRUSH_SECONDS - secs })} data-testid="teeth-timer-clock">{mmss(BRUSH_SECONDS - secs)}</div>
      <div className="teeth-timer__cue" data-testid="teeth-timer-cue">{done ? t('teeth.timer.done') : ms === 0 && !running ? t('teeth.timer.ready') : t(`teeth.timer.${QUADRANTS[q]}`)}</div>
      <ol className="teeth-timer__quads" aria-hidden="true">
        {QUADRANTS.map((name, i) => <li key={name} data-on={!done && (ms > 0 || running) && i === q ? true : undefined} data-past={done || i < q ? true : undefined}>{t(`teeth.timer.${name}`)}</li>)}
      </ol>
      <div className="sheet__actions">
        {ms > 0 && <Button onClick={reset} data-testid="teeth-timer-reset"><RotateCcw className="nav-icon" aria-hidden="true" />{t('teeth.timer.reset')}</Button>}
        {done ? <Button variant="primary" className="sheet__save" onClick={onClose} data-testid="teeth-timer-close">{t('teeth.timer.finish')}</Button>
          : running ? <Button variant="primary" className="sheet__save" onClick={pause} data-testid="teeth-timer-pause"><Pause className="nav-icon" aria-hidden="true" />{t('teeth.timer.pause')}</Button>
          : <Button variant="primary" className="sheet__save" onClick={start} data-testid="teeth-timer-start"><Play className="nav-icon" aria-hidden="true" />{t(ms > 0 ? 'teeth.timer.resume' : 'teeth.timer.start')}</Button>}
      </div>
    </div>
  );
}
