import { useEffect, useMemo, useRef, useState } from 'react';
import { segOn } from '../../lib/stepBar.ts';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { logMassage } from './moreActions.ts';
import { loc } from './guideParts.tsx';
import { MASSAGE_GUIDE } from './MassageGuide.tsx';
import { useTranslation } from 'react-i18next';
import { Check, Pause, Play } from 'lucide-react';
import { Button, Card, CloseButton } from '../../components/ui';
import { ToastHost } from '../../components/log/ToastHost';
import '../../lib/log/strings';
import { mmss, startTimer, timerFraction, timerLeft, timerOver, type Timer } from '../../lib/live.ts';
import { buzz, useNow, useWakeLock } from '../live/hooks.ts';
import '../live/live.css';
import './moreStrings.ts';

const ZONES = ['neck', 'jaw', 'cheeks', 'eyes', 'forehead'] as const;

interface GuidedStep {
  key: string;
  title: string;
  detail?: string;
  seconds?: number;
}

/**
 * Face massage / gua sha, full screen:
 * - Either a guided technique (?tech=<id>) stepping through its instructions in order (timed only where needed; untimed steps advance on tap),
 * - Or the quick 2/3/5 minute 5-zone timer.
 */
export default function MassagePage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const techId = params.get('tech');
  const tech = MASSAGE_GUIDE?.techniques?.find((x) => x.id === techId);
  const min = [2, 3, 5].includes(Number(params.get('min'))) ? Number(params.get('min')) : (tech?.minutes ?? 3);
  const d = params.get('day');
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined;
  const per = Math.round((min * 60) / ZONES.length);

  const steps: GuidedStep[] = useMemo(() => {
    if (tech) {
      return tech.steps.map((s, idx) => ({
        key: `${tech.id}-${idx}`,
        title: loc(s, i18n.language),
        seconds: s.seconds,
      }));
    }
    return ZONES.map((z) => ({
      key: z,
      title: t(`skin.massage.zone.${z}.name`),
      detail: t(`skin.massage.zone.${z}.tip`),
      seconds: per,
    }));
  }, [tech, i18n.language, t, per]);

  const navigate = useNavigate();
  const locState = useLocation();
  const [i, setI] = useState(0);
  const cur = steps[i] ?? steps[0];
  const curSec = cur?.seconds ?? 0;
  const isTimed = curSec > 0;

  const [timer, setTimer] = useState<Timer>(() => startTimer(Date.now(), Math.max(1, steps[0]?.seconds ?? per)));
  const [paused, setPaused] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const now = useNow(!finished && isTimed && paused === null, 250);
  useWakeLock(!finished);
  const advancing = useRef(false);

  const advance = () => {
    if (i >= steps.length - 1) {
      setFinished(true);
      void logMassage(tech?.minutes ?? min, date);
      buzz();
      return;
    }
    const nextIdx = i + 1;
    const nextSec = steps[nextIdx]?.seconds ?? 0;
    setI(nextIdx);
    if (nextSec > 0) setTimer(startTimer(Date.now(), nextSec));
    setPaused(null);
    buzz();
  };

  useEffect(() => { advancing.current = false; }, [i]);
  useEffect(() => {
    if (!finished && isTimed && paused === null && timerOver(timer, now) && !advancing.current) {
      advancing.current = true;
      advance();
    }
  });

  const leave = () => { if (locState.key === 'default') navigate('/skincare/massage', { replace: true }); else navigate(-1); };
  const left = isTimed ? (paused ?? timerLeft(timer, now)) : 0;
  const heading = tech ? loc(tech.title, i18n.language) : t('skin.massage.title');
  const nextLabel = i >= steps.length - 1 ? 'skin.massage.done' : (tech ? 'skin.massage.nextStep' : 'skin.massage.next');

  return (
    <div className="live" data-testid="skin-massage-page">
      <header className="live-top">
        <CloseButton onClick={leave} testId="skin-massage-close" />
        {!finished && <span className="live-top__meta" data-testid="skin-massage-step">{t('skin.guided.stepOf', { n: i + 1, total: steps.length })}</span>}
      </header>
      {finished ? (
        <>
          <Card variant="skin" className="live-sum" data-testid="skin-massage-done">
            <span className="live-sum__mark"><Check aria-hidden="true" /></span>
            <h1 className="live-sum__title">{t('skin.massage.allDone')}</h1>
            <p className="live-sum__sub">{t('skin.massage.allDoneSub')}</p>
          </Card>
          <Button variant="primary" className="live-big" onClick={leave} data-testid="skin-massage-back">{t('skin.massage.back')}</Button>
        </>
      ) : (
        <>
          <div className="live-seg" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1} aria-label={t('skin.guided.stepOf', { n: i + 1, total: steps.length })}>
            {steps.map((s, k) => <span key={s.key} className={segOn(k, i) ? 'is-on' : ''} />)}
          </div>
          <div className="live-stepbody">
            <span className="skin-kicker">{heading}</span>
            <h1 className="live-step__title" data-testid="skin-massage-zone">{cur.title}</h1>
            {cur.detail && <p className="ui-muted live-step__detail" data-testid="skin-massage-tip">{cur.detail}</p>}
          </div>
          {isTimed && (
            <Card className="live-steptimer" data-testid="skin-massage-timer">
              <div className="live-rest__row">
                <span className="live-rest__label">{t('skin.massage.up')}</span>
                <span className="live-rest__time" data-testid="skin-massage-left">{mmss(left)}</span>
                <button type="button" className="icon-btn" aria-label={t(paused === null ? 'skin.massage.pause' : 'skin.massage.resume')} onClick={() => { if (paused === null) setPaused(timerLeft(timer, Date.now())); else { setTimer(startTimer(Date.now(), Math.max(1, paused))); setPaused(null); } }} data-testid="skin-massage-pause">
                  {paused === null ? <Pause className="nav-icon" aria-hidden="true" /> : <Play className="nav-icon" aria-hidden="true" />}
                </button>
              </div>
              <div className="live-bar" aria-hidden="true"><span style={{ width: `${Math.round((paused === null ? timerFraction(timer, now) : 1 - paused / curSec) * 100)}%` }} /></div>
            </Card>
          )}
          <Button variant="primary" className="live-big" onClick={advance} data-testid="skin-massage-next">{t(nextLabel)}</Button>
          <div className="live-step__foot"><span className="ui-muted live-step__next">{t('skin.massage.prep')}</span></div>
        </>
      )}
      <ToastHost />
    </div>
  );
}
