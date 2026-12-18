import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, Check, ChevronRight, Minus, Plus, Timer as TimerIcon } from 'lucide-react';
import { Button, Card, SwipeRow, TickMark, RemoveButton } from '../../components/ui';
import { useToast } from '../../lib/log';
import i18n from '../../i18n';
import { clampRest, currentExercise, liftText, lastSets, mmss, REST_STEP_SEC, startTimer, summarize, type LiveSet } from '../../lib/live.ts';
import { logService } from '../../lib/log';
import { updateRoutine } from '../calendar/routines.ts';
import { NumField } from './NumField.tsx';
import { HoldBar } from './HoldBar.tsx';
import { RestBar } from './RestBar.tsx';
import { Cues, LibraryList } from './ExercisePicker.tsx';
import { CoachLine, useCoach } from './Coach.tsx';
import { GeneCues } from '../fitness/GeneCues.tsx';
import { applySuggestion } from '../../lib/fitness/progress.ts';
import { addExerciseTo, addSetTo, removeExerciseFrom, removeSetFrom, editExercise, swapExerciseIn, useLive, type Session } from './session.ts';
import { cardioPaceSpeed } from '../fitness/exerciseRows.ts';
import { exLabel, routineLabel } from '../fitness/names.ts';

/** Live workout: current exercise open with its sets, the rest as one-line rows, a calm rest bar and Finish at the bottom. */
export function WorkoutView({ s, onFinish }: { s: Session; onFinish: () => void }) {
  const { t } = useTranslation();
  const upd = (fn: (c: Session) => Session) => useLive.getState().update(s.key, fn);
  const [open, setOpen] = useState(() => currentExercise(s.exercises));
  const [swap, setSwap] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const sum = summarize(s.exercises, s.startedAt, s.startedAt);
  const next = s.exercises[open + 1];
  // the dock is fixed to the bottom; a spacer as tall as it is lets the last item scroll fully above it
  const dock = useRef<HTMLDivElement>(null);
  const [dockH, setDockH] = useState(0);
  useLayoutEffect(() => {
    const el = dock.current; if (!el) return;
    const root = document.documentElement.style;
    const measure = () => { setDockH(el.offsetHeight); root.setProperty('--live-dock-h', `${el.offsetHeight}px`); }; // the toast sits above the dock
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => { ro.disconnect(); root.removeProperty('--live-dock-h'); };
  }, []);

  const tick = (ei: number, si: number) => {
    upd((c) => {
      const was = c.exercises[ei].sets[si].done;
      const n = editExercise(c, ei, (e) => ({ ...e, sets: e.sets.map((x, i) => (i === si ? { ...x, done: !was } : x)) }));
      if (was) return n;
      const all = n.exercises.every((e) => e.sets.every((x) => x.done));
      return { ...n, rest: all ? undefined : startTimer(Date.now(), c.exercises[ei].restSec) };
    });
    const cur = useLive.getState().sessions[s.key]?.exercises;
    if (cur?.[ei].sets.every((x) => x.done)) setOpen(currentExercise(cur));
  };
  const startHold = (ei: number, si: number) => {
    const e = s.exercises[ei]; const sec = e?.sets[si]?.seconds;
    if (!e || !sec) return;
    upd((c) => ({ ...c, rest: undefined, hold: { ...startTimer(Date.now(), sec), exId: e.id, si } }));
  };
  /** A hold ended (time ran out, or Done early): the seconds held go into the set, it counts as done and the rest timer starts. */
  const finishHold = (heldSec: number) => {
    const h = useLive.getState().sessions[s.key]?.hold; if (!h) return;
    upd((c) => {
      const ei = c.exercises.findIndex((x) => x.id === h.exId);
      if (ei < 0 || !c.exercises[ei].sets[h.si]) return { ...c, hold: undefined };
      const n = editExercise(c, ei, (e) => ({ ...e, sets: e.sets.map((x, i) => (i === h.si ? { ...x, seconds: Math.max(1, Math.round(heldSec)), done: true } : x)) }));
      const all = n.exercises.every((e) => e.sets.every((x) => x.done));
      return { ...n, hold: undefined, rest: all ? undefined : startTimer(Date.now(), c.exercises[ei].restSec) };
    });
    const cur = useLive.getState().sessions[s.key]?.exercises;
    const ei = cur?.findIndex((x) => x.id === h.exId) ?? -1;
    if (cur && ei >= 0 && cur[ei].sets.every((x) => x.done)) setOpen(currentExercise(cur));
  };
  const [revealed, setRevealed] = useState<string | null>(null);
  /** Remove with the same Undo toast as the rest of the app (the previous session state comes back). */
  const removeWith = (fn: (c: Session) => Session) => {
    const prev = useLive.getState().sessions[s.key];
    upd(fn); setRevealed(null);
    useToast.getState().show(i18n.t('log.removed'), { expiresAt: Date.now() + 6000, undo: async () => { useLive.getState().put(prev); return true; } });
  };
  const setSet = (ei: number, si: number, patch: Partial<LiveSet>) => upd((c) => editExercise(c, ei, (e) => ({ ...e, sets: e.sets.map((x, i) => (i === si ? { ...x, ...patch } : x)) })));

  return (
    <>
      <div className="live-head">
        <h1 className="live-title" data-testid="live-title">{routineLabel(s.routineId, s.title)}</h1>
        <p className="ui-muted">{t('live.exerciseOf', { n: Math.min(open + 1, s.exercises.length), total: s.exercises.length })} · {t('live.setsDone', { done: sum.setsDone, total: sum.setsTotal })}</p>
        <div className="live-bar" role="progressbar" aria-valuemin={0} aria-valuemax={sum.setsTotal} aria-valuenow={sum.setsDone}><span style={{ width: `${sum.setsTotal ? Math.round((sum.setsDone / sum.setsTotal) * 100) : 0}%` }} /></div>
      </div>

      <div className="live-list">
        {s.exercises.map((e, ei) => {
          const done = e.sets.filter((x) => x.done).length;
          if (ei !== open) {
            return (
              <SwipeRow key={e.id} id={e.id} revealed={revealed === e.id} setRevealed={setRevealed} onRemove={() => removeWith((c) => removeExerciseFrom(c, ei))} label={exLabel(e.name)} testId="live-ex-entry">
              <button type="button" className="ui-card live-collapsed" onClick={() => { setOpen(ei); setSwap(null); }} aria-label={t('live.open', { name: exLabel(e.name) })} data-testid="live-ex-row" data-done={done === e.sets.length || undefined}>
                <span className="live-collapsed__text"><span className="live-collapsed__name">{exLabel(e.name)}</span><span className="ui-muted">{t('live.setsDone', { done, total: e.sets.length })}</span></span>
                <span className="live-collapsed__mark" aria-hidden="true">{done === e.sets.length ? <Check /> : <ChevronRight />}</span>
              </button>
              </SwipeRow>
            );
          }
          return <Current key={e.id} s={s} ei={ei} revealed={revealed} setRevealed={setRevealed} removeWith={removeWith} swapping={swap === ei} onSwap={(v) => setSwap(v ? ei : null)} tick={tick} startHold={startHold} setSet={setSet} upd={upd} />;
        })}
        {adding ? (
          <AddRow placeholder={t('live.exerciseName')} cta={t('live.add')} onCancel={() => setAdding(false)} onSubmit={(name) => { upd((c) => addExerciseTo(c, name)); setAdding(false); setOpen(s.exercises.length); }} />
        ) : (
          <Button onClick={() => setAdding(true)} data-testid="live-add-ex"><Plus className="nav-icon" aria-hidden="true" />{t('live.addExercise')}</Button>
        )}
      </div>

      <div className="live-dock-spacer" style={{ height: dockH }} aria-hidden="true" />
      <div className="live-dock" ref={dock}>
        {s.hold && <HoldBar key={s.hold.endsAt} hold={s.hold} onDone={finishHold} onCancel={() => upd((c) => ({ ...c, hold: undefined }))} />}
        {!s.hold && s.rest && <RestBar rest={s.rest} onChange={(r) => upd((c) => ({ ...c, rest: r }))} onSkip={() => upd((c) => ({ ...c, rest: undefined }))} />}
        {next && <p className="ui-muted live-dock__next">{t('live.upNext', { name: exLabel(next.name) })}, {t('live.sets', { count: next.sets.length })}</p>}
        <Button variant="primary" className="live-big" onClick={onFinish} data-testid="live-finish">{t('live.finish')}</Button>
      </div>
    </>
  );
}

function AddRow({ placeholder, cta, onSubmit, onCancel, initial = '' }: { placeholder: string; cta: string; onSubmit: (v: string) => void; onCancel: () => void; initial?: string }) {
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  return (
    <form className="live-add" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v); }}>
      <input className="ui-input" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus data-testid="live-name-input" />
      <Button type="submit" variant="primary" disabled={!v.trim()} data-testid="live-name-ok">{cta}</Button>
      <Button onClick={onCancel}>{t('live.cancel')}</Button>
      <div className="live-add__list"><LibraryList query={v} onPick={onSubmit} /></div>
    </form>
  );
}

function Current({ s, ei, swapping, onSwap, tick, startHold, setSet, upd, revealed, setRevealed, removeWith }: { s: Session; ei: number; revealed: string | null; setRevealed: (id: string | null) => void; removeWith: (fn: (c: Session) => Session) => void; swapping: boolean; onSwap: (v: boolean) => void; tick: (ei: number, si: number) => void; startHold: (ei: number, si: number) => void; setSet: (ei: number, si: number, p: Partial<LiveSet>) => void; upd: (fn: (c: Session) => Session) => void }) {
  const { t } = useTranslation();
  const e = s.exercises[ei];
  const last = useMemo(() => lastSets(s.history, e.name, s.date), [s.history, e.name, s.date]);
  const kg = t('live.kg');
  const coach = useCoach(s, e);
  const alsoRoutine = async (name: string) => {
    upd((c) => swapExerciseIn(c, ei, name));
    const routine = (await logService('routines').list()).find((r) => r.id === s.routineId);
    if (routine && e.stepId) await updateRoutine(routine, { steps: routine.steps.map((st) => (st.id === e.stepId ? { ...st, title: name.trim() } : st)) });
  };
  const sameAsLast = () => last && upd((c) => editExercise(c, ei, (x) => ({ ...x, sets: last.map((l) => (x.timed ? { reps: 0, seconds: l.seconds ?? l.reps, done: false } : { reps: l.reps, ...(l.weightKg != null ? { weightKg: l.weightKg } : {}), done: false })) })));
  const curSet = e.sets.findIndex((x) => !x.done);
  return (
    <>
      <Card variant="fitness" className="live-now" data-testid="live-current">
        <div className="live-now__head">
          <div className="live-now__text">
            <span className="live-now__eyebrow">{last ? t('live.lastTime', { text: liftText(e.timed ? { seconds: last[0].seconds ?? last[0].reps } : last[0], kg, t('live.sec')) }) : t('live.firstTime')}</span>
            <h2 className="live-now__name" data-testid="live-ex-name">{exLabel(e.name)}</h2>
          </div>
          <button type="button" className="ui-btn ui-btn--sm" onClick={() => onSwap(!swapping)} data-testid="live-swap"><ArrowLeftRight className="nav-icon" aria-hidden="true" />{t('live.swap')}</button>
        </div>
        {swapping && <SwapPanel name={e.name} canRoutine={!!e.stepId} onJust={(n) => { upd((c) => swapExerciseIn(c, ei, n)); onSwap(false); }} onRoutine={(n) => { void alsoRoutine(n); onSwap(false); }} onRemove={() => { onSwap(false); removeWith((c) => removeExerciseFrom(c, ei)); }} />}
        <div className="live-now__same">
          <span className="live-now__caption">{last ? t('live.filledFromLast') : t('live.filledDefault')}</span>
          {last && <Button variant="primary" size="sm" disabled={e.sets.some((x) => x.done)} onClick={sameAsLast} data-testid="live-same">{t('live.sameAsLast')}</Button>}
        </div>
        {coach && <CoachLine sug={coach} name={exLabel(e.name)} onUse={() => upd((c) => editExercise(c, ei, (x) => ({ ...x, sets: applySuggestion(x.sets, coach) })))} />}
        <Cues name={e.name} />
      </Card>
      <Card className="live-setcard" data-testid="live-sets-card">
        {e.cardio ? (() => {
          const x = e.sets[0] ?? { reps: 0, seconds: 1200, done: false };
          const mins = x.seconds != null ? Math.round((x.seconds / 60) * 10) / 10 : undefined;
          const km = x.distanceM != null ? Math.round((x.distanceM / 1000) * 100) / 100 : undefined;
          const pace = cardioPaceSpeed(x.seconds, x.distanceM);
          return (
            <div className="fit-cardio" data-testid="live-cardio">
              <div className="fit-boxes fit-boxes--2">
                <NumField value={mins} onChange={(v) => setSet(ei, 0, { seconds: v != null ? Math.round(v * 60) : undefined })} unit="min" label={t('fit.cardio.timeMin')} decimal testId="live-cardio-min" />
                <NumField value={km} onChange={(v) => setSet(ei, 0, { distanceM: v != null ? Math.round(v * 1000) : undefined })} unit="km" label={t('fit.cardio.distanceKm')} decimal testId="live-cardio-km" />
                <NumField value={x.elevationM} onChange={(v) => setSet(ei, 0, { elevationM: v })} unit="m" label={t('fit.cardio.climbedM')} testId="live-cardio-elev" />
                <NumField value={x.kcal} onChange={(v) => setSet(ei, 0, { kcal: v })} unit="kcal" label={t('fit.cardio.kcal')} testId="live-cardio-kcal" />
              </div>
              {pace && <p className="ui-muted fit-cardio__pace">{t('fit.cardio.paceSpeed', { pace: pace.pace, speed: pace.speedKmh })}</p>}
              <div className="live-now__foot">
                <span className="ui-muted">{t('fit.cardio.more')}</span>
                <button type="button" className="cal-occ__tick live-tick" aria-pressed={x.done} aria-label={t(x.done ? 'live.untickSet' : 'live.tickSet', { n: 1 })} onClick={() => tick(ei, 0)} data-testid="live-tick">
                  <TickMark />
                </button>
              </div>
            </div>
          );
        })() : (
          <>
            <ul className="live-sets">
              {e.sets.map((x, si) => (
                <li key={si}>
                  <SwipeRow id={`${e.id}-${si}`} revealed={revealed === `${e.id}-${si}`} setRevealed={setRevealed} onRemove={() => removeWith((c) => removeSetFrom(c, ei, si))} label={t('live.set', { n: si + 1 })} testId="live-set-entry">
                  <div className="live-set" data-done={x.done || undefined} data-current={si === curSet || undefined} data-testid="live-set">
                  <span className="live-set__n">{t('live.set', { n: si + 1 })}</span>
                  {e.timed ? (
                    <>
                      <NumField value={x.seconds} onChange={(v) => setSet(ei, si, { seconds: v ?? 0 })} unit={t('live.sec')} label={t('live.secOf', { n: si + 1 })} testId="live-secs" />
                      {x.done || !x.seconds ? <span aria-hidden="true" /> : (
                        <Button className="live-hold-start" onClick={() => startHold(ei, si)} aria-label={t('live.startHold', { time: mmss(x.seconds) })} disabled={!!s.hold} data-testid="live-hold-start"><TimerIcon className="nav-icon" aria-hidden="true" /></Button>
                      )}
                    </>
                  ) : (
                    <>
                      <NumField value={x.reps} onChange={(v) => setSet(ei, si, { reps: v ?? 0 })} unit={t('live.reps')} label={t('live.repsOf', { n: si + 1 })} testId="live-reps" />
                      <NumField value={x.weightKg} onChange={(v) => setSet(ei, si, { weightKg: v })} unit={kg} label={t('live.kgOf', { n: si + 1 })} decimal testId="live-kg" />
                    </>
                  )}
                  <button type="button" className="cal-occ__tick live-tick" aria-pressed={x.done} aria-label={t(x.done ? 'live.untickSet' : 'live.tickSet', { n: si + 1 })} onClick={() => tick(ei, si)} data-testid="live-tick">
                    <TickMark />
                  </button>
                  </div>
                  </SwipeRow>
                </li>
              ))}
            </ul>
            <div className="live-now__foot">
              <Button size="sm" onClick={() => upd((c) => addSetTo(c, ei))} data-testid="live-add-set"><Plus className="nav-icon" aria-hidden="true" />{t('live.addSet')}</Button>
              <div className="live-restset">
                <span className="ui-muted">{t('live.rest')} {mmss(e.restSec)}</span>
                <button type="button" className="icon-btn" aria-label={t('live.restShorter')} onClick={() => upd((c) => editExercise(c, ei, (x) => ({ ...x, restSec: clampRest(x.restSec - REST_STEP_SEC) })))}><Minus className="nav-icon" aria-hidden="true" /></button>
                <button type="button" className="icon-btn" aria-label={t('live.restLonger')} onClick={() => upd((c) => editExercise(c, ei, (x) => ({ ...x, restSec: clampRest(x.restSec + REST_STEP_SEC) })))}><Plus className="nav-icon" aria-hidden="true" /></button>
              </div>
            </div>
          </>
        )}
      </Card>
      <GeneCues name={e.name} />
    </>
  );
}

function SwapPanel({ name, canRoutine, onJust, onRoutine, onRemove }: { name: string; canRoutine: boolean; onRemove: () => void; onJust: (n: string) => void; onRoutine: (n: string) => void}) {
  const { t } = useTranslation();
  const [v, setV] = useState('');
  const ok = !!v.trim() && v.trim() !== name;
  return (
    <div className="live-swap" role="group" aria-label={t('live.swapTitle')}>
      <input className="ui-input" value={v} onChange={(e) => setV(e.target.value)} placeholder={t('live.exerciseName')} aria-label={t('live.exerciseName')} autoFocus data-testid="live-swap-input" />
      <LibraryList query={v} current={name} onPick={setV} />
      <div className="live-swap__btns">
        <RemoveButton onClick={onRemove} data-testid="live-remove-ex" />
        <Button variant="primary" disabled={!ok} onClick={() => onJust(v)} data-testid="live-swap-today">{t('live.justToday')}</Button>
        {canRoutine && <Button disabled={!ok} onClick={() => onRoutine(v)} data-testid="live-swap-routine">{t('live.alsoRoutine')}</Button>}
      </div>
    </div>
  );
}
