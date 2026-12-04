import { useEffect, useRef, useState } from 'react';
import { segOn } from '../../lib/stepBar.ts';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, RotateCcw, Timer as TimerIcon } from 'lucide-react';
import { Button, Card, CloseButton } from '../../components/ui';
import { ToastHost } from '../../components/log/ToastHost';
import '../../lib/log/strings';
import { mmss, startTimer, timerFraction, timerLeft, timerOver, type Timer } from '../../lib/live.ts';
import type { RoutineStep } from '../../lib/hair/routine.ts';
import { buzz, useNow, useWakeLock } from '../live/hooks.ts';
import { prepareAudio, ringBell } from '../mind/bell.ts';
import { StepHowTo } from './StepHowTo.tsx';
import { phaseOf } from '../../lib/hair/howTo.ts';
import '../live/live.css';
import { finishGuided } from './actions.ts';
import { hairRows } from './dayRows.ts';
import { stepLabel } from './labels.ts';
import { useHair } from './hooks.ts';
import './strings.ts';

type State = 'done' | 'skipped' | undefined;

/**
 * Guided routine, full screen (route /haircare/routine, `?lazy=1` for the Lazy version): one step at a time with the product, the amount,
 * a tip and a wait timer where the step needs one. Finishing ticks the routine for today (the Calendar and Today show the same tick).
 */
export default function GuidedPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const lazy = params.get('lazy') === '1';
  const navigate = useNavigate();
  const loc = useLocation();
  const hair = useHair();
  const d = params.get('day');
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= hair.today ? d : hair.today;
  // "When I wash" has no plan: Guide me is the Wash day routine, the same as the Today card
  const day = hair.free ? { date, kind: 'wash' as const, mask: false, oil: false } : hair.days(date, 1)[0];
  const steps = hair.steps(day, lazy);
  const [i, setI] = useState(0);
  const [states, setStates] = useState<State[]>([]);
  const [timer, setTimer] = useState<{ at: number; t: Timer } | null>(null);
  const [finished, setFinished] = useState(false);
  const now = useNow(!!timer, 250);
  useWakeLock(!finished);
  const buzzed = useRef(0);
  const cur = timer && timer.at === i ? timer.t : undefined;
  const over = cur ? timerOver(cur, now) : false;
  useEffect(() => { if (cur && over && buzzed.current !== cur.endsAt) { buzzed.current = cur.endsAt; buzz(); ringBell(); } }, [over, cur]);

  const startStepTimer = (sec: number) => { prepareAudio(); setTimer({ at: i, t: startTimer(Date.now(), sec) }); }; // the tap lets iOS play the bell when time is up
  const name = t('hair.routines.title') + (lazy ? ` · ${t('hair.guided.lazy')}` : '');
  const leave = () => { if (loc.key === 'default') navigate('/haircare', { replace: true }); else navigate(-1); };
  const step = steps[i];
  const last = i >= steps.length - 1;
  const go = (state: 'done' | 'skipped') => {
    const next = states.slice(); next[i] = state;
    setStates(next);
    setTimer(null);
    if (last) { setFinished(true); finish(next); } else setI(i + 1);
  };
  /** Finishing ticks what she did and keeps what she skipped skipped (the card's ids, the same ones its rows use). */
  const finish = (st: State[]) => {
    const r = hairRows(hair, day, date, t);
    const idOf = (s: RoutineStep) => s.product?.id ?? s.key;
    const pick = (v: State) => steps.flatMap((s, k) => (st[k] === v && r.all.includes(idOf(s)) ? [idOf(s)] : []));
    void finishGuided(date, r.everyId, pick('done'), pick('skipped'), r.snap);
  };

  if (hair.loading) return <div className="live" data-testid="hair-guided" />;
  return (
    <div className="live" data-testid="hair-guided" data-lazy={lazy || undefined}>
      <header className="live-top">
        <CloseButton onClick={leave} testId="hair-guided-close" />
        {!finished && step && <span className="live-top__meta" data-testid="hair-guided-step">{t('hair.guided.stepOf', { n: i + 1, total: steps.length })}</span>}
      </header>
      {finished ? (
        <>
          <Card variant="skin" className="live-sum" data-testid="hair-guided-done">
            <span className="live-sum__mark"><Check aria-hidden="true" /></span>
            <h1 className="live-sum__title">{t('hair.guided.allDone', { routine: name })}</h1>
            <p className="live-sum__sub">{t('hair.guided.allDoneSub')}</p>
          </Card>
          <Button variant="primary" className="live-big" onClick={leave} data-testid="hair-guided-back">{t('hair.guided.back')}</Button>
        </>
      ) : step && (
        <>
          <div className="live-seg" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1} aria-label={t('hair.guided.stepOf', { n: i + 1, total: steps.length })}>
            {steps.map((s, k) => <span key={`${s.key}${k}`} className={segOn(k, i) ? 'is-on' : ''} data-state={states[k]} />)}
          </div>
          <div className="live-stepbody">
            <span className="hair-kicker" data-testid="hair-step-kicker">{stepLabel(step, t)}</span>
            {day.kind === 'wash' && <span className="hair-kicker" data-testid="hair-step-phase">{t(`hair.how.phase.${phaseOf(step.key, step.product)}`)}</span>}
            <h1 className="live-step__title" data-testid="hair-step-title">{step.product?.name ?? stepLabel(step, t)}</h1>
            <StepHowTo stepKey={step.key} product={step.product} prefix="hair-step" />
          </div>
          {step.waitSec ? (
            <Card className="live-steptimer" data-testid="hair-step-timer">
              {cur ? (
                <>
                  <div className="live-rest__row">
                    <span className="live-rest__label">{over ? t('hair.guided.up') : t('hair.guided.leaveOn')}</span>
                    <span className="live-rest__time" data-testid="hair-timer-left">{mmss(timerLeft(cur, now))}</span>
                    <button type="button" className="icon-btn" aria-label={t('hair.guided.again')} onClick={() => startStepTimer(step.waitSec!)} data-testid="hair-timer-again"><RotateCcw className="nav-icon" aria-hidden="true" /></button>
                  </div>
                  <div className="live-bar" aria-hidden="true"><span style={{ width: `${Math.round(timerFraction(cur, now) * 100)}%` }} /></div>
                </>
              ) : (
                <Button onClick={() => startStepTimer(step.waitSec!)} data-testid="hair-timer-start"><TimerIcon className="nav-icon" aria-hidden="true" />{t('hair.guided.startTimer', { time: mmss(step.waitSec) })}</Button>
              )}
            </Card>
          ) : null}
          <Button variant="primary" className="live-big" onClick={() => go('done')} data-testid="hair-next">{t(last ? 'hair.guided.finish' : 'hair.guided.next')}</Button>
          <div className="live-step__foot">
            <button type="button" className="live-link" onClick={() => go('skipped')} data-testid="hair-skip">{t('hair.guided.skip')}</button>
            {!last && <span className="ui-muted live-step__next">{t('hair.guided.nextUp', { name: steps[i + 1].product?.name ?? stepLabel(steps[i + 1], t) })}</span>}
          </div>
        </>
      )}
      <ToastHost />
    </div>
  );
}
