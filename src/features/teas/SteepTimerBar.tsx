import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { Button } from '../../components/ui';
import type { InventoryItem } from '../../lib/db/entities.ts';

export interface ActiveTimer {
  item: InventoryItem;
  totalSec: number;
  startedAt: number;
}

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function SteepTimerBar({
  timer,
  onClose,
  onLogCup,
}: {
  timer: ActiveTimer;
  onClose: () => void;
  onLogCup: (item: InventoryItem) => void;
}) {
  const { t } = useTranslation();
  const [remaining, setRemaining] = useState(timer.totalSec);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    setRemaining(timer.totalSec);
    setRunning(true);
  }, [timer.item.id, timer.totalSec, timer.startedAt]);

  useEffect(() => {
    if (!running || remaining <= 0) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, remaining <= 0]);

  const done = remaining <= 0;

  return (
    <div className={`tea-timer ${done ? 'tea-timer--done' : ''}`} data-testid="tea-timer">
      <div className="tea-timer__head">
        <span className="tea-timer__title">
          <Timer className="nav-icon" aria-hidden="true" />
          {done ? t('tea.timerDone', { name: timer.item.name }) : t('tea.timerTitle', { name: timer.item.name })}
        </span>
        <button type="button" className="tea-timer__x" onClick={onClose} aria-label={t('tea.timerClose')}>
          <X className="nav-icon" aria-hidden="true" />
        </button>
      </div>
      <div className="tea-timer__body">
        <span className="tea-timer__clock" data-testid="tea-timer-clock">{fmtClock(remaining)}</span>
        <div className="tea-timer__acts">
          {!done && (
            <Button size="sm" onClick={() => setRunning((r) => !r)}>
              {running ? <Pause className="nav-icon" aria-hidden="true" /> : <Play className="nav-icon" aria-hidden="true" />}
              {running ? t('tea.timerPause') : t('tea.timerResume')}
            </Button>
          )}
          <Button size="sm" onClick={() => { setRemaining(timer.totalSec); setRunning(true); }} aria-label={t('tea.timerReset')}>
            <RotateCcw className="nav-icon" aria-hidden="true" />
          </Button>
          <Button size="sm" variant="primary" onClick={() => { onLogCup(timer.item); onClose(); }} data-testid="tea-timer-log">
            <Check className="nav-icon" aria-hidden="true" />
            {t('tea.timerLog')}
          </Button>
        </div>
      </div>
    </div>
  );
}
