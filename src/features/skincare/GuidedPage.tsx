import { useEffect, useRef, useState } from 'react';
import { segOn } from '../../lib/stepBar.ts';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Check, RotateCcw, Timer as TimerIcon } from 'lucide-react';
import { Button, Card, CloseButton } from '../../components/ui';
import { ToastHost } from '../../components/log/ToastHost';
import '../../lib/log/strings';
import { mmss, startTimer, timerFraction, timerLeft, timerOver, type Timer } from '../../lib/live.ts';
import type { RoutineStep, When } from '../../lib/skin/routine.ts';
import { buzz, useNow, useWakeLock } from '../live/hooks.ts';
import '../live/live.css';
import { finishGuided } from './actions.ts';
import { skinDayRows } from './dayRows.tsx';
import { stepLabel } from './labels.ts';
import { useSkin, type Skin } from './hooks.ts';
import './strings.ts';

type State = 'done' | 'skipped' | undefined;

function stepTexts(s: RoutineStep, skin: Skin, t: TFunction): { amount: string; tip: string; why?: string } {
  const base = s.key === 'active' ? `skin.step.active.${s.type}` : `skin.step.${s.key}`;
  let tip = t(`${base}.tip`);
  if (s.key === 'spf' && skin.dna.spfMin) tip = `${t('skin.step.spf.min', { n: skin.dna.spfMin })} ${tip}`;
  return { amount: t(`${base}.amount`), tip, why: s.key === 'buffer' ? t('skin.guided.buffer', { genes: skin.dna.genes.join(', ') }) : undefined };
}

/**
 * Guided routine, full screen (route /skincare/routine/:when, `?lazy=1` for the Lazy version): one step at a time with the product, the amount,
 * a tip and a wait timer where the step needs one. Finishing ticks the routine for today (the Calendar and Today show the same tick).
 */
export default function GuidedPage() {
  const { t } = useTranslation();
  const { when } = useParams();
  const [params] = useSearchParams();
  const w: When = when === 'am' ? 'am' : 'pm';
  const lazy = params.get('lazy') === '1';
  const navigate = useNavigate();
  const loc = useLocation();
  const skin = useSkin();
  const d = params.get('day');
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= skin.today ? d : skin.today;
  const steps = skin.steps(w, lazy, undefined, date);
  const [i, setI] = useState(0);
  const [states, setStates] = useState<State[]>([]);
  const [timer, setTimer] = useState<{ at: number; t: Timer } | null>(null);
  const [finished, setFinished] = useState(false);
  const now = useNow(!!timer, 250);
  useWakeLock(!finished);
  const buzzed = useRef(0);
  const cur = timer && timer.at === i ? timer.t : undefined;
  const over = cur ? timerOver(cur, now) : false;
  useEffect(() => { if (cur && over && buzzed.current !== cur.endsAt) { buzzed.current = cur.endsAt; buzz(); } }, [over, cur]);

  const name = t(`skin.routines.${w}`) + (lazy ? ` · ${t('skin.guided.lazy')}` : '');
  const leave = () => { if (loc.key === 'default') navigate('/skincare', { replace: true }); else navigate(-1); };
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
    const d = skinDayRows(skin, date, w, false, t);
    const idOf = (s: RoutineStep) => s.product?.id ?? s.key;
    const pick = (v: State) => steps.flatMap((s, k) => (st[k] === v && d.all.includes(idOf(s)) ? [idOf(s)] : []));
    void finishGuided(w, date, d.everyId, pick('done'), pick('skipped'), d.snap);
  };

  return (
    <div className="live" data-testid="skin-guided" data-when={w} data-lazy={lazy || undefined}>
      <header className="live-top">
        <CloseButton onClick={leave} testId="skin-guided-close" />
        {!finished && step && <span className="live-top__meta" data-testid="skin-guided-step">{t('skin.guided.stepOf', { n: i + 1, total: steps.length })}</span>}
      </header>
      {finished ? (
        <>
          <Card variant="skin" className="live-sum" data-testid="skin-guided-done">
            <span className="live-sum__mark"><Check aria-hidden="true" /></span>
            <h1 className="live-sum__title">{t('skin.guided.allDone', { routine: name })}</h1>
            <p className="live-sum__sub">{t('skin.guided.allDoneSub')}</p>
          </Card>
          <Button variant="primary" className="live-big" onClick={leave} data-testid="skin-guided-back">{t('skin.guided.back')}</Button>
        </>
      ) : step && (
        <>
          <div className="live-seg" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1} aria-label={t('skin.guided.stepOf', { n: i + 1, total: steps.length })}>
            {steps.map((s, k) => <span key={`${s.key}${k}`} className={segOn(k, i) ? 'is-on' : ''} data-state={states[k]} />)}
          </div>
          <div className="live-stepbody">
            <span className="skin-kicker" data-testid="skin-step-kicker">{stepLabel(step, t)}</span>
            <h1 className="live-step__title" data-testid="skin-step-title">{step.product?.name ?? stepLabel(step, t)}</h1>
            {(() => { const x = stepTexts(step, skin, t); return (
              <>
                <p className="skin-amount" data-testid="skin-step-amount">{x.amount}</p>
                <p className="ui-muted live-step__detail" data-testid="skin-step-tip">{x.tip}</p>
                {x.why && <p className="ui-muted live-step__detail" data-testid="skin-step-why">{x.why}</p>}
              </>
            ); })()}
          </div>
          {step.waitSec ? (
            <Card className="live-steptimer" data-testid="skin-step-timer">
              {cur ? (
                <>
                  <div className="live-rest__row">
                    <span className="live-rest__label">{over ? t('skin.guided.up') : t('skin.guided.dry')}</span>
                    <span className="live-rest__time" data-testid="skin-timer-left">{mmss(timerLeft(cur, now))}</span>
                    <button type="button" className="icon-btn" aria-label={t('skin.guided.again')} onClick={() => setTimer({ at: i, t: startTimer(Date.now(), step.waitSec!) })} data-testid="skin-timer-again"><RotateCcw className="nav-icon" aria-hidden="true" /></button>
                  </div>
                  <div className="live-bar" aria-hidden="true"><span style={{ width: `${Math.round(timerFraction(cur, now) * 100)}%` }} /></div>
                </>
              ) : (
                <Button onClick={() => setTimer({ at: i, t: startTimer(Date.now(), step.waitSec!) })} data-testid="skin-timer-start"><TimerIcon className="nav-icon" aria-hidden="true" />{t('skin.guided.startTimer', { time: mmss(step.waitSec) })}</Button>
              )}
            </Card>
          ) : null}
          <Button variant="primary" className="live-big" onClick={() => go('done')} data-testid="skin-next">{t(last ? 'skin.guided.finish' : 'skin.guided.next')}</Button>
          <div className="live-step__foot">
            <button type="button" className="live-link" onClick={() => go('skipped')} data-testid="skin-skip">{t('skin.guided.skip')}</button>
            {!last && <span className="ui-muted live-step__next">{t('skin.guided.nextUp', { name: steps[i + 1].product?.name ?? stepLabel(steps[i + 1], t) })}</span>}
          </div>
        </>
      )}
      <ToastHost />
    </div>
  );
}
