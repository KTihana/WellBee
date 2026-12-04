import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { adjustTimer, mmss, REST_STEP_SEC, timerFraction, timerLeft, timerOver, type Timer } from '../../lib/live.ts';
import { buzz, useNow } from './hooks.ts';

/** Calm rest bar: time left, a fill that grows, -15 / +15 and Skip. Timestamp based. At the end it buzzes once and says "Ready when you are". */
export function RestBar({ rest, onChange, onSkip }: { rest: Timer; onChange: (t: Timer) => void; onSkip: () => void }) {
  const { t } = useTranslation();
  const now = useNow(true, 250);
  const done = timerOver(rest, now);
  const buzzed = useRef<number>(0);
  useEffect(() => { if (done && buzzed.current !== rest.endsAt) { buzzed.current = rest.endsAt; buzz(); } }, [done, rest.endsAt]);
  return (
    <div className={`live-rest${done ? ' live-rest--done' : ''}`} role="timer" aria-live="off" data-testid="rest-bar" data-over={done || undefined}>
      <div className="live-rest__row">
        <div className="live-rest__text">
          <span className="live-rest__label">{done ? t('live.restDone') : t('live.restLeft')}</span>
          {!done && <span className="live-rest__time" data-testid="rest-time">{mmss(timerLeft(rest, now))}</span>}
        </div>
        {!done && (
          <>
            <button type="button" className="icon-btn" aria-label={t('live.restShorter')} onClick={() => onChange(adjustTimer(rest, -REST_STEP_SEC, Date.now()))}><Minus className="nav-icon" aria-hidden="true" /></button>
            <button type="button" className="icon-btn" aria-label={t('live.restLonger')} onClick={() => onChange(adjustTimer(rest, REST_STEP_SEC, Date.now()))}><Plus className="nav-icon" aria-hidden="true" /></button>
          </>
        )}
        <button type="button" className="ui-btn ui-btn--sm" onClick={onSkip} data-testid="rest-skip">{t(done ? 'live.ok' : 'live.skip')}</button>
      </div>
      <div className="live-bar" aria-hidden="true"><span style={{ width: `${Math.round(timerFraction(rest, now) * 100)}%` }} /></div>
    </div>
  );
}
