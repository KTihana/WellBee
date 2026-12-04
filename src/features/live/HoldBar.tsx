import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import { Button } from '../../components/ui';
import { mmss, timerFraction, timerLeft, timerOver, type Timer } from '../../lib/live.ts';
import { buzz, useNow } from './hooks.ts';

/** Countdown for a hold (plank): time left, a growing bar, Done (records the time held so far) and a close button. At zero it buzzes once and records the full time. */
export function HoldBar({ hold, onDone, onCancel }: { hold: Timer; onDone: (heldSec: number) => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const now = useNow(true, 250);
  const over = timerOver(hold, now);
  const fired = useRef(0);
  useEffect(() => { if (over && fired.current !== hold.endsAt) { fired.current = hold.endsAt; buzz(); onDone(hold.totalSec); } }, [over, hold, onDone]);
  const held = Math.min(hold.totalSec, Math.max(1, hold.totalSec - timerLeft(hold, now)));
  return (
    <div className="live-rest live-hold" role="timer" aria-live="off" data-testid="hold-bar">
      <div className="live-rest__row">
        <div className="live-rest__text">
          <span className="live-rest__label">{t('live.hold')}</span>
          <span className="live-rest__time" data-testid="hold-time">{mmss(timerLeft(hold, now))}</span>
        </div>
        <button type="button" className="icon-btn" aria-label={t('live.holdCancel')} onClick={onCancel} data-testid="hold-cancel"><X className="nav-icon" aria-hidden="true" /></button>
        <Button variant="primary" size="sm" onClick={() => onDone(held)} data-testid="hold-done"><Check className="nav-icon" aria-hidden="true" />{t('live.done')}</Button>
      </div>
      <div className="live-bar" aria-hidden="true"><span style={{ width: `${Math.round(timerFraction(hold, now) * 100)}%` }} /></div>
    </div>
  );
}
