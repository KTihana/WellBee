import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { Button, ProgressRing, Disclosure } from '../../components/ui';
import { sessionAt, MIN_SCALE, type PatternId, type PhaseKind } from './engine.ts';
import { useElapsed, useReducedMotion } from './hooks.ts';

export interface DoneInfo { durationSec: number; notes?: string[] }
interface Common { onDone: (i: DoneInfo) => void; onExit: () => void }

const RING = 100; // viewBox units; the ring is drawn on a 100 x 100 grid and scaled by CSS

/** Guided breathing: a circle that grows on "In", shrinks on "Out"; reduced motion swaps scaling for a fade and a progress ring. */
export function Breathing({ pattern, minutes, vibrate, onDone, onExit }: Common & { pattern: PatternId; minutes: number; vibrate: boolean }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const elapsed = useElapsed(true);
  const s = sessionAt(pattern, minutes, elapsed);
  const key = `${s.cycle}:${s.index}`;
  const last = useRef('');
  const [armed, setArmed] = useState(false); // first paint at the start size, then animate to the target
  useEffect(() => { const id = requestAnimationFrame(() => setArmed(true)); return () => cancelAnimationFrame(id); }, []);
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    if (vibrate && typeof navigator.vibrate === 'function') navigator.vibrate(s.phase.kind === 'out' ? 30 : 60);
  }, [key, vibrate, s.phase.kind]);
  const total = Math.round((elapsed + s.remainingMs) / 1000);
  useEffect(() => { if (s.done) onDone({ durationSec: total }); }, [s.done]); // eslint-disable-line react-hooks/exhaustive-deps

  const { phase } = s;
  const target = armed ? phase.to : phase.from;
  const remaining = Math.ceil(s.remainingMs / 1000);
  const fmt = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const growing = phase.kind === 'in' || phase.kind === 'in2';
  const r = RING / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <div className="calm-run" data-testid="calm-breathing">
      <div className="calm-stage" role="img" aria-label={t('calm.breathAria')}>
        <div className="calm-orb" data-reduced={reduced}
          style={reduced
            ? { opacity: 0.35 + 0.65 * ((target - MIN_SCALE) / (1 - MIN_SCALE)), transitionDuration: `${phase.sec}s` }
            : { transform: `scale(${target})`, transitionDuration: `${phase.sec}s` }} />
        {reduced && (
          <svg className="calm-stage__ring" viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true">
            <circle className="calm-stage__track" cx={RING / 2} cy={RING / 2} r={r} fill="none" style={{ strokeWidth: 'var(--stroke-strong)' }} />
            <circle className="calm-stage__fill" cx={RING / 2} cy={RING / 2} r={r} fill="none" style={{ strokeWidth: 'var(--stroke-strong)' }}
              strokeDasharray={c} strokeDashoffset={c * (1 - s.progress)} />
          </svg>
        )}
        <div className="calm-stage__label" aria-live="off">
          <span className="calm-stage__word" data-grow={growing}>{t(`calm.breath.${phase.kind as PhaseKind}`)}</span>
          <span className="calm-stage__count">{s.secLeft}</span>
        </div>
      </div>
      <p className="ui-muted calm-run__meta" aria-label={t('calm.secondsLeft', { n: remaining })}>{fmt}</p>
      <Button onClick={onExit}>{t('calm.end')}</Button>
    </div>
  );
}

const LOOK_MS = 8000;
/** 5-second-ish look around: a gentle ring fills over 8 s, then "Done". */
export function LookAround({ onDone }: Common) {
  const { t } = useTranslation();
  const ms = useElapsed(true);
  const fin = ms >= LOOK_MS;
  return (
    <div className="calm-run" data-testid="calm-look">
      <h3 className="calm-run__title">{t('calm.look.title')}</h3>
      <p className="calm-run__text">{t('calm.look.text')}</p>
      <ProgressRing value={Math.min(ms, LOOK_MS)} max={LOOK_MS} size={168} stroke={10}>{fin ? '' : Math.ceil((LOOK_MS - ms) / 1000)}</ProgressRing>
      <p className="ui-muted calm-run__meta">{t('calm.look.hint')}</p>
      <Button variant="primary" className="calm-run__cta" disabled={!fin} onClick={() => onDone({ durationSec: Math.round(LOOK_MS / 1000) })}>{t('calm.done')}</Button>
    </div>
  );
}

const SENSES = ['see', 'hear', 'touch', 'smell', 'taste'] as const;
/** 5-4-3-2-1: tap through five steps. A tiny note per step stays hidden behind "Add a note". */
export function Grounding({ onDone }: Common) {
  const { t } = useTranslation();
  const [i, setI] = useState(0);
  const [notes, setNotes] = useState<string[]>(['', '', '', '', '']);
  const [open, setOpen] = useState(false);
  const t0 = useRef(performance.now());
  const count = 5 - i;
  const lastStep = i === SENSES.length - 1;
  const go = (n: number) => { setI(n); setOpen(false); };
  return (
    <div className="calm-run" data-testid="calm-grounding">
      <p className="ui-muted calm-run__meta">{t('calm.ground.step', { n: i + 1 })}</p>
      <div className="calm-big" aria-hidden="true">{count}</div>
      <p className="calm-run__text" aria-live="polite">{t(`calm.ground.${SENSES[i]}`)}</p>
      <div className="calm-dots" aria-hidden="true">{SENSES.map((_, k) => <span key={k} className="calm-dot" data-on={k <= i} />)}</div>
      <Disclosure open={open} onToggle={() => setOpen(!open)}>{t('calm.ground.addNote')}</Disclosure>
      {open && (
        <label className="field calm-note">
          <span className="field__label">{t('calm.ground.noteLabel')}</span>
          <input className="ui-input field__input" type="text" maxLength={120} value={notes[i]} placeholder={t('calm.ground.notePlaceholder')}
            onChange={(e) => setNotes(notes.map((n, k) => (k === i ? e.target.value : n)))} />
        </label>
      )}
      <div className="calm-actions">
        <Button disabled={i === 0} onClick={() => go(i - 1)}>{t('calm.back')}</Button>
        <Button variant="primary" onClick={() => (lastStep
          ? onDone({ durationSec: Math.round((performance.now() - t0.current) / 1000), notes: notes.some(Boolean) ? notes : undefined })
          : go(i + 1))}>{lastStep ? t('calm.done') : t('calm.next')}</Button>
      </div>
    </div>
  );
}

const SCAN_STEPS = 10;
const SCAN_STEP_MS = 6000;
/** About 60 s of text-only steps, head to toes. Auto-advances; pause and back are always there. */
export function BodyScan({ onDone }: Common) {
  const { t } = useTranslation();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const stepMs = useElapsedStep(i, paused);
  useEffect(() => {
    if (stepMs < SCAN_STEP_MS) return;
    if (i + 1 >= SCAN_STEPS) onDone({ durationSec: SCAN_STEPS * SCAN_STEP_MS / 1000 }); else setI(i + 1);
  }, [stepMs]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="calm-run" data-testid="calm-bodyscan">
      <p className="ui-muted calm-run__meta">{t('calm.scan.progress', { n: i + 1, total: SCAN_STEPS })}</p>
      <p className="calm-run__text calm-run__text--big" aria-live="polite" key={i}>{t(`calm.scan.s${i + 1}`)}</p>
      <div className="calm-bar" role="progressbar" aria-valuemin={0} aria-valuemax={SCAN_STEPS} aria-valuenow={i + 1}>
        <span className="calm-bar__fill" style={{ width: `${((i + Math.min(1, stepMs / SCAN_STEP_MS)) / SCAN_STEPS) * 100}%` }} />
      </div>
      <div className="calm-actions">
        <Button disabled={i === 0} onClick={() => setI(i - 1)}>{t('calm.back')}</Button>
        <Button onClick={() => setPaused(!paused)}>{paused ? t('calm.resume') : t('calm.pause')}</Button>
        <Button variant="primary" onClick={() => (i + 1 >= SCAN_STEPS ? onDone({ durationSec: SCAN_STEPS * SCAN_STEP_MS / 1000 }) : setI(i + 1))}>{t('calm.next')}</Button>
      </div>
    </div>
  );
}

/** Elapsed ms within the current step; resets whenever the step changes. */
function useElapsedStep(step: number, paused: boolean) {
  const [ms, setMs] = useState(0);
  const base = useRef(0);
  useEffect(() => { base.current = 0; setMs(0); }, [step]);
  useEffect(() => {
    if (paused) return;
    const t0 = performance.now() - base.current;
    const id = window.setInterval(() => { base.current = performance.now() - t0; setMs(base.current); }, 100);
    return () => window.clearInterval(id);
  }, [paused, step]);
  return ms;
}
