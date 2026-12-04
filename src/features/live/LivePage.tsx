import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton } from '../../components/ui';
import { ToastHost } from '../../components/log/ToastHost';
import '../../lib/log/strings';
import '../nutrition/strings.ts';
import { canGoLive, mmss } from '../../lib/live.ts';
import { occurrencesInRange } from '../../lib/calendar.ts';
import { restoreDrafts } from './draft.ts';
import { logService } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { useNow, useWakeLock } from './hooks.ts';
import { StepView } from './StepView.tsx';
import { Summary } from './Summary.tsx';
import { WorkoutView } from './WorkoutView.tsx';
import { buildSession, finishSession, hasProgress, sessionKey, useLive } from './session.ts';
import './strings.ts';
import './live.css';

/** Route /live/:itemId/:date. Full screen, outside the app shell. Resumes a session left open earlier today. */
export default function LivePage() {
  const { t } = useTranslation();
  const { itemId = '', date = '' } = useParams();
  const navigate = useNavigate();
  const loc = useLocation();
  const key = sessionKey(itemId, date);
  const s = useLive((st) => st.sessions[key]);
  const [missing, setMissing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const running = !!s && !s.finished;
  const now = useNow(running, 1000);
  useWakeLock(running);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        await restoreDrafts();
        const cur = useLive.getState().sessions[key];
        if (cur && !cur.finished) return;
        const item = (await logService('calendarItems').list()).find((i) => i.id === itemId);
        const routine = item?.routineId ? (await logService('routines').list()).find((r) => r.id === item.routineId) : undefined;
        if (!item || !routine || !canGoLive(routine)) { if (!off) setMissing(true); return; }
        const history = await logService('workouts').list();
        // the day's own title ("Only this day" override) wins over the routine name
        const y = Number(date.slice(0, 4));
        const rows = await logService('calendarCompletions').repo.byDateRange(`${y - 1}${date.slice(4)}`, `${y + 1}${date.slice(4)}`);
        const title = occurrencesInRange([item], rows, date, date).find((o) => o.itemId === item.id)?.item.title;
        if (!off && !(useLive.getState().sessions[key] && !useLive.getState().sessions[key].finished)) useLive.getState().put(buildSession(item, routine, date, history, Date.now(), title));
      } catch { if (!off) setMissing(true); }
    })();
    return () => { off = true; };
  }, [key, itemId, date]);

  const leave = (drop: boolean) => { if (drop) useLive.getState().drop(key); if (loc.key === 'default') navigate('/calendar', { replace: true }); else navigate(-1); };
  const close = () => { if (!s || s.finished) leave(true); else if (hasProgress(s)) setConfirm(true); else leave(true); };
  const finish = () => { if (s) void finishSession(s); };

  return (
    <div className="live" data-testid="live-page" data-mode={s?.mode}>
      <header className="live-top">
        <CloseButton onClick={close} testId="live-close" />
        {s && !s.finished && s.mode === 'workout' && <span className="live-top__meta" data-testid="live-elapsed">{t('live.elapsed', { time: mmss((now - s.startedAt) / 1000) })}</span>}
        {s && !s.finished && s.mode === 'steps' && <span className="live-top__meta">{t('live.stepOf', { n: s.stepIdx + 1, total: s.steps.length })}</span>}
      </header>
      {missing && (
        <div className="live-missing"><p>{t('live.notFound')}</p><Button variant="primary" onClick={() => leave(false)}>{t('live.back')}</Button></div>
      )}
      {s && s.finished && <Summary s={s} onDone={() => leave(true)} />}
      {s && !s.finished && (s.mode === 'workout' ? <WorkoutView s={s} onFinish={finish} /> : <StepView s={s} onFinish={() => { const c = useLive.getState().sessions[key]; if (c) void finishSession(c); }} />)}
      <Sheet open={confirm} onClose={() => setConfirm(false)} labelledBy="live-leave-title">
        <div className="sheet__body">
          <h2 id="live-leave-title" className="ui-card__title">{t('live.leaveTitle')}</h2>
          <div className="live-swap__btns">
            <Button variant="primary" onClick={() => setConfirm(false)} data-testid="live-keep">{t('live.keepGoing')}</Button>
            <Button onClick={() => { setConfirm(false); leave(false); }} data-testid="live-leave">{t('live.leave')}</Button>
            <Button className="sheet__delete" onClick={() => { setConfirm(false); leave(true); }} data-testid="live-discard">{t('live.discard')}</Button>
          </div>
        </div>
      </Sheet>
      <ToastHost />
    </div>
  );
}
