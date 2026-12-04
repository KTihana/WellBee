import { useEffect, useRef } from 'react';
import { segOn } from '../../lib/stepBar.ts';
import { useTranslation } from 'react-i18next';
import { RotateCcw, Timer as TimerIcon } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { mmss, startTimer, timerFraction, timerLeft, timerOver } from '../../lib/live.ts';
import { buzz, useNow } from './hooks.ts';
import { useLive, type Session } from './session.ts';
import { exLabel } from '../fitness/names.ts';

/** Step by step: one step per screen, a big Next, an optional timer when the step has a duration. */
export function StepView({ s, onFinish }: { s: Session; onFinish: () => void }) {
  const { t } = useTranslation();
  const upd = (fn: (c: Session) => Session) => useLive.getState().update(s.key, fn);
  const i = s.stepIdx; const step = s.steps[i]; const last = i >= s.steps.length - 1;
  const timer = s.stepTimer && s.stepTimer.at === i ? s.stepTimer : undefined;
  const now = useNow(!!timer, 250);
  const over = timer ? timerOver(timer, now) : false;
  const buzzed = useRef(0);
  useEffect(() => { if (timer && over && buzzed.current !== timer.endsAt) { buzzed.current = timer.endsAt; buzz(); } }, [over, timer]);
  const go = (state: 'done' | 'skipped') => {
    const stateNext = s.stepState.slice(); stateNext[i] = state;
    upd((c) => ({ ...c, stepState: stateNext, stepIdx: last ? c.stepIdx : i + 1, stepTimer: undefined }));
    if (last) onFinish(); // the store is updated synchronously, so Finish reads the final state
  };
  if (!step) return null;
  return (
    <>
      <div className="live-seg" role="progressbar" aria-valuemin={1} aria-valuemax={s.steps.length} aria-valuenow={i + 1} aria-label={t('live.stepOf', { n: i + 1, total: s.steps.length })}>
        {s.steps.map((st, k) => <span key={st.id} className={segOn(k, i) ? 'is-on' : ''} data-state={s.stepState[k]} />)}
      </div>
      <div className="live-stepbody">
        <h1 className="live-step__title" data-testid="live-step-title">{exLabel(step.title)}</h1>
        {step.detail && <p className="ui-muted live-step__detail">{step.detail}</p>}
      </div>
      {step.durationSec ? (
        <Card className="live-steptimer" data-testid="step-timer">
          {timer ? (
            <>
              <div className="live-rest__row">
                <span className="live-rest__label">{over ? t('live.timeUp') : t('live.timer')}</span>
                <span className="live-rest__time">{mmss(timerLeft(timer, now))}</span>
                <button type="button" className="live-circle" aria-label={t('live.resetTimer')} onClick={() => upd((c) => ({ ...c, stepTimer: { ...startTimer(Date.now(), step.durationSec!), at: i } }))}><span><RotateCcw className="nav-icon" aria-hidden="true" /></span></button>
              </div>
              <div className="live-bar" aria-hidden="true"><span style={{ width: `${Math.round(timerFraction(timer, now) * 100)}%` }} /></div>
            </>
          ) : (
            <Button onClick={() => upd((c) => ({ ...c, stepTimer: { ...startTimer(Date.now(), step.durationSec!), at: i } }))} data-testid="step-timer-start">
              <TimerIcon className="nav-icon" aria-hidden="true" />{t('live.startTimer', { time: mmss(step.durationSec) })}
            </Button>
          )}
        </Card>
      ) : null}
      <Button variant="primary" className="live-big" onClick={() => go('done')} data-testid="live-next">{t(last ? 'live.finishSteps' : 'live.nextStep')}</Button>
      <div className="live-step__foot">
        <button type="button" className="live-link" onClick={() => go('skipped')} data-testid="live-skip">{t('live.skipStep')}</button>
        {!last && <span className="ui-muted live-step__next">{t('live.nextUp', { name: exLabel(s.steps[i + 1].title) })}</span>}
      </div>
    </>
  );
}
