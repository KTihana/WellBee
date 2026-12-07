import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { Button, Card, Chip, CloseButton, DaySwitcher, Disclosure, RemoveButton, Segmented, SortableStack, SwipeRow } from '../../components/ui';
import type { DateKey, PracticeSession } from '../../lib/db/entities.ts';
import { logService, useLog } from '../../lib/log';
import { clock, doneSeconds, isFinished, live, MIN_LOG_SEC, pauseTimer, perDay, remainingMs, resumeTimer, startTimer, weekTotals, type PracticeKind, type TimerState } from '../../lib/mind/practice.ts';
import { COLD_TYPES, DRK, LEARN_TYPES, MEDITATION_CHIPS, PRESETS, SRC } from '../../lib/mind/practiceTypes.ts';
import { webPermission } from '../../lib/reminders/web.ts';
import { Dots, type DotOcc } from '../calendar/Dots.tsx';
import { dayNum, shift, shiftMonths, WEEKDAY_LETTERS } from '../calendar/dates.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { keepAwake, prepareAudio, ringBell, softVibrate } from './bell.ts';
import { HelpedAsk } from './CareCards.tsx';
import './careStrings.ts';
import { fmtExact, fmtLen, logSession, removeSession } from './practiceActions.ts';
import { recentWhat } from './practiceRows.ts';
import './practiceStrings.ts';
import '../live/live.css';
import './mind.css';

const GRID = 'page-grid settings-grid settings-flow';
const KEY = (k: PracticeKind) => `wellbee-practice-timer-${k}`;
interface Saved { t: TimerState; type?: string }
const loc = (lang: string) => (lang === 'hr' ? 'hr-HR' : 'en-GB');
const typesOf = (kind: PracticeKind, extra?: string): string[] => { const base: string[] = kind === 'meditation' ? [...MEDITATION_CHIPS] : [...COLD_TYPES]; return extra && !base.includes(extra) ? [...base, extra] : base; };

/* ---------- weekly goal (kept in the encrypted kv store, silent) ---------- */
function useGoal(kind: PracticeKind): [number, (n: number) => void] {
  const kv = useLog('kv');
  const id = `pref:practiceGoal:${kind}`;
  const row = kv.items.find((r) => r.id === id && !r.deletedAt);
  const goal = row ? Number(row.value) || 0 : 0;
  const set = (n: number) => { const v = String(Math.max(0, Math.min(7, n))); void (row ? logService('kv').update(id, { value: v }) : logService('kv').create({ id, value: v })); };
  return [goal, set];
}

/* ---------- timer ---------- */
function Timer({ kind, type, setType, bellOn, from, onLogged, day, onAdd }: { kind: PracticeKind; type?: string; setType: (t?: string) => void; bellOn: boolean; from?: { id: string; sec: number; nonce: number }; onLogged?: (type?: string) => void; day?: string; onAdd?: () => void }) {
  const { t } = useTranslation();
  const presets = PRESETS[kind];
  const [secs, setSecs] = useState<number>(presets[1]);
  const [more, setMore] = useState(false);
  const [custom, setCustom] = useState(false); // the 'Custom' length with a stepper
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [logging, setLogging] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const finishing = useRef(false);
  useEffect(() => { // "Try it" from Learn: that type and its suggested length
    if (!from) return;
    setType(from.id);
    setSecs(from.sec);
  }, [from?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // resume a timer that was running when the tab was left or the phone locked (the time is computed from timestamps)
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY(kind)) ?? 'null') as Saved | null; if (s?.t) { setTimer(s.t); if (s.type) setType(s.type); } } catch { /* none */ }
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const persist = (s: TimerState | null) => { try { if (s) localStorage.setItem(KEY(kind), JSON.stringify({ t: s, type } satisfies Saved)); else localStorage.removeItem(KEY(kind)); } catch { /* no storage */ } };

  const clear = () => { setTimer(null); persist(null); void keepAwake(false); finishing.current = false; };
  const finish = async (s: TimerState, secs: number, completed: boolean) => {
    if (finishing.current) return;
    finishing.current = true;
    if (completed) { ringBell(); softVibrate(); notifyEnd(t(`practice.${kind}.title`), fmtLen(secs)); }
    clear();
    if (secs >= MIN_LOG_SEC && await logSession(kind, { seconds: secs, plannedSec: s.plannedSec, type, source: 'timer', date: day })) onLogged?.(type);
  };

  useEffect(() => {
    if (!timer) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [timer]);
  useEffect(() => {
    if (!timer) return;
    if (isFinished(timer, now)) { void finish(timer, timer.plannedSec, true); return; }
  }, [now, timer]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepBy = kind === 'meditation' ? 60 : 10, minSec = kind === 'meditation' ? 60 : 10, maxSec = kind === 'meditation' ? 3 * 3600 : 600;
  const seconds = secs, valid = secs >= minSec && secs <= maxSec;
  const start = () => {
    if (!valid) return;
    prepareAudio(); void keepAwake(true); finishing.current = false;
    const s = startTimer(seconds, Date.now()); setNow(Date.now()); setTimer(s); persist(s);
  };
  const pause = () => { if (!timer) return; const s = pauseTimer(timer, Date.now()); setTimer(s); persist(s); void keepAwake(false); };
  const resume = () => { if (!timer) return; const s = resumeTimer(timer, Date.now()); setNow(Date.now()); setTimer(s); persist(s); void keepAwake(true); };
  const end = () => { if (timer) void finish(timer, doneSeconds(timer, Date.now()), false); };
  const logNow = async () => {
    if (!valid || logging) return;
    setLogging(true);
    try {
      if (await logSession(kind, { seconds, type, source: 'manual', date: day })) onLogged?.(type);
    } finally {
      setLogging(false);
    }
  };

  const running = !!timer;
  const paused = timer?.pausedLeftMs != null;
  const chips = typesOf(kind, type);
  const isCustom = custom || !(presets as readonly number[]).includes(secs);
  return (
    <Card className="mind-step mind-timer" data-testid={`${kind}-timer`} data-running={running}>
      <div className="mind-step__view" data-on={!running} aria-hidden={running} inert={running}>
        <h2 className="ui-card__title">{t(`practice.${kind}.title`)}</h2>
        <Segmented label={t(`practice.${kind}.title`)} value={isCustom ? 'custom' : String(secs)} onChange={(v) => { if (v === 'custom') setCustom(true); else { setCustom(false); setSecs(Number(v)); } }} testId="timer-presets"
          options={[...presets.map((p) => ({ value: String(p), label: fmtLen(p), testId: `preset-${p}` })), { value: 'custom', label: t('practice.custom'), testId: 'preset-custom' }]} />
        {isCustom && <div className="mind-timer__len" role="group" aria-label={t('practice.length')}>
          <button type="button" className="icon-btn" aria-label="−" disabled={secs <= minSec} onClick={() => setSecs(Math.max(minSec, secs - stepBy))} data-testid="len-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
          <b className="mind-timer__lenval" data-testid="len-val">{fmtExact(secs)}</b>
          <button type="button" className="icon-btn" aria-label="+" disabled={secs >= maxSec} onClick={() => setSecs(Math.min(maxSec, secs + stepBy))} data-testid="len-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
        </div>}
        <Disclosure open={more} onToggle={() => setMore(!more)} testId="timer-more">{t('practice.more')}</Disclosure>
        {more && (
          <>
            <div className="ui-chips" role="group" aria-label={t('practice.type')}>
              {chips.map((c) => <Chip key={c} active={type === c} onClick={() => setType(type === c ? undefined : c)} data-testid={`type-${c}`}>{t(`practice.${kind}.chip.${c}`)}</Chip>)}
            </div>
            {onAdd && <Button onClick={onAdd} data-testid="practice-add"><Plus className="nav-icon" aria-hidden="true" />{t('practice.add')}</Button>}
          </>
        )}
        {kind === 'cold' ? (
          <div className="mind-vent__actions">
            <Button variant="primary" disabled={!valid || logging} onClick={() => void logNow()} data-testid="timer-log">{t('practice.logNow')}</Button>
            <Button disabled={!valid || logging} onClick={start} data-testid="timer-start">{t('practice.startTimer')}</Button>
          </div>
        ) : (
          <Button variant="primary" block disabled={!valid} onClick={start} data-testid="timer-start">{t('practice.start')}</Button>
        )}
      </div>
      <div className="mind-step__view mind-timer__run" data-on={running} aria-hidden={!running} inert={!running}>
        <h2 className="ui-card__title">{type ? t(`practice.${kind}.type.${type}`) : t(`practice.${kind}.title`)}</h2>
        <div className="mind-timer__clock" role="timer" aria-live="off" data-testid="timer-clock">{timer ? clock(remainingMs(timer, now)) : '0:00'}</div>
        <div className="mind-vent__actions">
          <Button variant="primary" onClick={paused ? resume : pause} data-testid="timer-pause">{t(paused ? 'practice.resume' : 'practice.pause')}</Button>
          <Button onClick={end} data-testid="timer-end">{t('practice.end')}</Button>
        </div>
        <p className="ui-muted mind-vent__state">{t('practice.keepOn')}</p>
      </div>
    </Card>
  );
}

/** A quiet notification when the timer ends, only where it is already allowed (no prompt here). It cannot fire while the page is suspended. */
function notifyEnd(title: string, body: string): void {
  try { if (webPermission() === 'granted') { const n = new Notification(title, { body, tag: 'practice-end' }); n.onclick = () => { window.focus(); n.close(); }; } } catch { /* not possible here */ }
}

/* ---------- add by hand ---------- */
function AddSheet({ open, onClose, kind, day }: { open: boolean; onClose: () => void; kind: PracticeKind; day: DateKey }) {
  return <Sheet open={open} onClose={onClose} labelledBy="practice-add-title"><AddForm key={day} kind={kind} onClose={onClose} day={day} /></Sheet>;
}
function AddForm({ kind, onClose, day }: { kind: PracticeKind; onClose: () => void; day: DateKey }) {
  const { t } = useTranslation();
  const uid = useId();
  const [date, setDate] = useState(day);
  const [len, setLen] = useState('');
  const [type, setType] = useState<string | undefined>();
  const unit = kind === 'meditation' ? 60 : 1;
  const secs = Math.round(Number(len.replace(',', '.')) * unit);
  const ok = Number.isFinite(secs) && secs >= 1 && date <= dayKey();
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!ok) return; const r = await logSession(kind, { seconds: secs, type, source: 'manual', date, time: date === dayKey() ? undefined : '12:00' }); if (r) onClose(); };
  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head"><h2 id="practice-add-title" className="ui-card__title">{t('practice.addTitle')}</h2><CloseButton onClick={onClose} /></div>
      <div className="ui-stack">
        <div className="field"><label htmlFor={`${uid}-d`} className="field__label">{t('practice.date')}</label><input id={`${uid}-d`} type="date" className="ui-input field__input" value={date} max={dayKey()} onChange={(e) => setDate(e.target.value)} data-testid="add-date" /></div>
        <div className="field"><label htmlFor={`${uid}-l`} className="field__label">{t('practice.length')} ({t(kind === 'meditation' ? 'practice.minutesIn' : 'practice.secondsIn').toLowerCase()})</label><input id={`${uid}-l`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={len} onChange={(e) => setLen(e.target.value)} data-autofocus data-testid="add-length" /></div>
        <div className="ui-chips" role="group" aria-label={t('practice.type')}>{typesOf(kind).map((c) => <Chip key={c} active={type === c} onClick={() => setType(type === c ? undefined : c)}>{t(`practice.${kind}.chip.${c}`)}</Chip>)}</div>
      </div>
      <div className="sheet__actions"><Button variant="primary" type="submit" disabled={!ok} data-testid="add-save">{t('practice.save')}</Button></div>
    </form>
  );
}

/* ---------- habit tracker ---------- */
/** One day: its sessions with their lengths (the grid itself shows only done / not done), a way to remove one, and "Add" for that day. */
function DaySheet({ kind, day, items, onClose, onAdd }: { kind: PracticeKind; day: DateKey | null; items: PracticeSession[]; onClose: () => void; onAdd: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const rows = day ? live(items, kind).filter((s) => s.date === day) : [];
  return (
    <Sheet open={!!day} onClose={onClose} labelledBy="practice-day-title">
      {day && (
        <div className="sheet__body" data-testid="practice-day">
          <div className="sheet__head">
            <h2 id="practice-day-title" className="ui-card__title">{new Date(`${day}T12:00:00`).toLocaleDateString(loc(i18n.language), { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            <CloseButton onClick={onClose} />
          </div>
          {rows.length === 0 ? <p className="ui-muted">{t('practice.noneDay')}</p> : (
            <ul className="mind-day__list">
              {rows.map((s) => (
                <li key={s.id} className="mind-day__row" data-testid="day-session">
                  <span className="mind-day__what"><b>{s.type ? t(`practice.${kind}.type.${s.type}`) : t(`practice.${kind}.title`)}</b><span className="ui-muted">{s.time ?? ''}</span></span>
                  <span className="mind-day__len">{fmtLen(s.seconds)}</span>
                  <RemoveButton label={t('practice.remove')} onClick={() => { void removeSession(s); }} data-testid="day-remove" />
                </li>
              ))}
            </ul>
          )}
          {day <= dayKey() && <div className="sheet__actions"><Button onClick={() => onAdd(day)} data-testid="day-add"><Plus className="nav-icon" aria-hidden="true" />{t('practice.add')}</Button></div>}
        </div>
      )}
    </Sheet>
  );
}

/** This week: "2 of 3 this week", the optional weekly goal, and Add. */
function Week({ kind, items, onAdd }: { kind: PracticeKind; items: PracticeSession[]; onAdd: () => void }) {
  const { t } = useTranslation();
  const [goal, setGoal] = useGoal(kind);
  const week = weekTotals(items, kind, dayKey());
  return (
    <Card className="mind-habit ui-stack" data-testid={`${kind}-habit`}>
      <div className="mind-habit__head">
        <h2 className="ui-card__title">{t('practice.thisWeek')}</h2>
        <Button size="sm" onClick={onAdd} data-testid="add-session"><Plus className="nav-icon" aria-hidden="true" />{t('practice.add')}</Button>
      </div>
      <div className="mind-habit__goal">
        <div className="mind-habit__big" data-testid="week-line">{goal ? t('practice.bigOf', { n: week.days, goal }) : t('practice.times', { count: week.days })}</div>
        <span className="mind-habit__stepper" role="group" aria-label={t('practice.goal')}>
          <button type="button" className="icon-btn" aria-label="−" disabled={goal <= 0} onClick={() => setGoal(goal - 1)} data-testid="goal-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
          <b className="mind-habit__goalval" data-testid="goal-val">{goal ? t('practice.goalN', { n: goal }) : t('practice.noGoal')}</b>
          <button type="button" className="icon-btn" aria-label="+" disabled={goal >= 7} onClick={() => setGoal(goal + 1)} data-testid="goal-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
        </span>
      </div>
    </Card>
  );
}

/** The Calendar's own month card, like the Fitness Plan month card: ‹ month › pill on top, the `cal` grid (equal cells, tabular numbers, today underlined), a solid Dots mark on each day done. Lengths are in the day sheet. */
function Month({ kind, items, onOpen }: { kind: PracticeKind; items: PracticeSession[]; onOpen: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const today = dayKey();
  const [anchor, setAnchor] = useState(`${today.slice(0, 7)}-01`);
  const pd = useMemo(() => perDay(items, kind), [items, kind]);
  const first = (() => { const wd = (new Date(`${anchor}T12:00:00`).getDay() + 6) % 7; return shift(anchor, -wd); })();
  const next = shiftMonths(anchor, 1);
  const days = useMemo(() => { const out: DateKey[] = []; for (let d = first; out.length < 42 && (d < next || out.length % 7 !== 0); d = shift(d, 1)) out.push(d); return out; }, [first, next]);
  const title = new Date(`${anchor}T12:00:00`).toLocaleDateString(loc(lang), { month: 'long', year: 'numeric' });
  const dots = (n: number, d: string): DotOcc[] => Array.from({ length: Math.min(n, 3) }, (_, i) => ({ key: `${d}${i}`, item: { type: 'workout' } as never, status: 'done' }));
  return (
    <Card className="cal cal-month ui-stack mind-month" data-testid={`${kind}-month`}>
      <div className="day-switcher cal-step">
        <button type="button" className="day-switcher__btn" aria-label={t('practice.prevMonth')} onClick={() => setAnchor(shiftMonths(anchor, -1))}><ChevronLeft className="nav-icon" aria-hidden="true" /></button>
        <span className="day-switcher__label cal-step__label" aria-live="polite" data-testid="month-label">{title}</span>
        <button type="button" className="day-switcher__btn" aria-label={t('practice.nextMonth')} disabled={anchor.slice(0, 7) >= today.slice(0, 7)} onClick={() => setAnchor(next)}><ChevronRight className="nav-icon" aria-hidden="true" /></button>
      </div>
      <div className="cal-grid cal-grid--head" aria-hidden="true">{WEEKDAY_LETTERS[lang].map((l, i) => <span key={i}>{l}</span>)}</div>
      <div className="cal-grid" data-testid="month-grid">
        {days.map((d) => {
          const inMonth = d.slice(0, 7) === anchor.slice(0, 7), v = pd.get(d);
          return (
            <button key={d} type="button" className={`cal-cell${d === today ? ' cal-cell--today' : ''}${inMonth ? '' : ' cal-cell--out'}`} data-done={v ? '' : undefined} data-testid="month-cell"
              aria-label={`${new Date(`${d}T12:00:00`).toLocaleDateString(loc(lang), { weekday: 'long', day: 'numeric', month: 'short' })}${v ? `, ${fmtLen(v.sec)}` : ''}`} disabled={d > today} onClick={() => onOpen(d)}>
              <span className="cal-cell__num">{dayNum(d)}</span>
              <Dots occ={v ? dots(v.n, d) : []} />
            </button>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------- learn ---------- */
function SrcLinks({ ids }: { ids: readonly (keyof typeof SRC)[] }) {
  const { t } = useTranslation();
  if (!ids.length) return null;
  return <div className="dna-reason__meta">{ids.map((k) => <a key={k} href={SRC[k].url} target="_blank" rel="noreferrer noopener" aria-label={`${t('practice.source')}: ${SRC[k].label}`}>{SRC[k].label}</a>)}</div>;
}
function MeditationLearn({ items, onTry }: { items: ReturnType<typeof useLog<'practiceLog'>>['items']; onTry: (id: string) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const done = live(items, 'meditation');
  const tried = new Set(done.map((s) => s.type));
  const next = done.length >= 3 ? LEARN_TYPES.find((x) => !tried.has(x.id)) : undefined;
  return (
    <Card className="mind-learn" data-testid="meditation-learn">
      <h2 className="ui-card__title">{t('practice.learn')}</h2>
      {next && <p className="ui-muted mind-learn__next" data-testid="untried">{t('practice.untried', { name: t(`practice.meditation.type.${next.id}`) })}</p>}
      <ul className="mind-learn__list">
        {LEARN_TYPES.map((x) => (
          <li key={x.id} className="mind-learn__item" data-testid={`learn-${x.id}`}>
            <button type="button" className="mind-learn__head" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
              <b>{t(`practice.meditation.type.${x.id}`)}</b>
              <span className="ui-muted">{tried.has(x.id) ? '✓ ' : ''}{t('practice.min', { n: x.minutes })}</span>
            </button>
            {open === x.id && (
              <div className="mind-learn__body">
                {t(`practice.meditation.what.${x.id}`).split('\n').map((p, i) => <p key={i}>{p}</p>)}
                <div className="ui-muted">{t('practice.how')}</div>
                <ol>{(t(`practice.meditation.howTo.${x.id}`, { returnObjects: true }) as string[]).map((s, i) => <li key={i}>{s}</li>)}</ol>
                <div className="ui-muted">{t('practice.helps')}</div>
                <p>{t(`practice.meditation.helps.${x.id}`)}</p>
                <SrcLinks ids={x.sources} />
                {DRK[x.id] && <div className="dna-reason__meta"><a href={DRK[x.id].url} target="_blank" rel="noreferrer noopener" data-testid={`drk-${x.id}`}>{t('practice.watch', { title: DRK[x.id].title })}</a></div>}
                <Button variant="primary" onClick={() => onTry(x.id)} data-testid={`try-${x.id}`}>{t('practice.tryIt')} · {t('practice.min', { n: x.minutes })}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="ui-muted">{t('practice.meditation.note')}</p>
    </Card>
  );
}
function ColdLearn() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const rows: { id: 'what' | 'start' | 'research' | 'safety'; text: string; src: (keyof typeof SRC)[] }[] = [
    { id: 'what', text: t('practice.cold.whatText'), src: [] }, { id: 'start', text: t('practice.cold.startText'), src: [] },
    { id: 'research', text: t('practice.cold.researchText'), src: ['buijze'] }, { id: 'safety', text: t('practice.cold.safetyText'), src: ['raynaud', 'metOffice'] },
  ];
  return (
    <Card className="mind-learn" data-testid="cold-learn">
      <h2 className="ui-card__title">{t('practice.learn')}</h2>
      <ul className="mind-learn__list">
        {rows.map((r) => (
          <li key={r.id} className="mind-learn__item">
            <button type="button" className="mind-learn__head" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}><b>{t(`practice.cold.learn.${r.id}`)}</b></button>
            {open === r.id && <div className="mind-learn__body"><p>{r.text}</p><SrcLinks ids={r.src} /></div>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ---------- recent ---------- */
function Recent({ kind, items }: { kind: PracticeKind; items: ReturnType<typeof useLog<'practiceLog'>>['items'] }) {
  const { t, i18n } = useTranslation();
  const [revealed, setRevealed] = useState<string | null>(null);
  const rows = live(items, kind).reverse().slice(0, 8);
  return (
    <Card data-testid={`${kind}-recent`}>
      <h2 className="ui-card__title">{t('practice.recent')}</h2>
      {rows.length === 0 ? <p className="ui-muted">{t('practice.empty')}</p> : (
        <ul className="water__list">
          {rows.map((s) => (
            <li key={s.id}>
              <SwipeRow id={s.id} revealed={revealed === s.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeSession(s); }} label={t('practice.remove')} testId="session-row">
                <div className="mind-hist"><span className="mind-entry__time">{new Date(`${s.date}T12:00:00`).toLocaleDateString(loc(i18n.language), { day: 'numeric', month: 'short' })}</span><span>{recentWhat(kind, s.type) ? t(`practice.${kind}.type.${s.type}`) : ''}</span><span className="mind-hist__len">{fmtLen(s.seconds)}</span></div>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function GuidedMethod({ id, day, onClose, onLogged }: { id: string; day: DateKey; onClose: () => void; onLogged: () => void }) {
  const { t } = useTranslation();
  const def = LEARN_TYPES.find((x) => x.id === id);
  const totalSec = (def?.minutes ?? 10) * 60;
  const steps = t(`practice.meditation.howTo.${id}`, { returnObjects: true }) as string[];
  const [stepIdx, setStepIdx] = useState(0);
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [logging, setLogging] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const finishing = useRef(false);

  const finish = async (secs: number, completed: boolean) => {
    if (finishing.current) return;
    finishing.current = true;
    if (completed) { ringBell(); softVibrate(); notifyEnd(t(`practice.meditation.type.${id}`), fmtLen(secs)); }
    setTimer(null);
    void keepAwake(false);
    if (secs >= MIN_LOG_SEC && await logSession('meditation', { seconds: secs, plannedSec: totalSec, type: id, source: 'timer', date: day })) onLogged();
    onClose();
  };

  useEffect(() => {
    if (!timer) return;
    const tid = window.setInterval(() => setNow(Date.now()), 250);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(tid); document.removeEventListener('visibilitychange', vis); };
  }, [timer]);

  useEffect(() => {
    if (timer && isFinished(timer, now)) void finish(timer.plannedSec, true);
  }, [now, timer]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    prepareAudio(); void keepAwake(true); finishing.current = false;
    setNow(Date.now()); setTimer(startTimer(totalSec, Date.now()));
  };
  const paused = timer?.pausedLeftMs != null;
  const pause = () => { if (timer) { setTimer(pauseTimer(timer, Date.now())); void keepAwake(false); } };
  const resume = () => { if (timer) { setTimer(resumeTimer(timer, Date.now())); void keepAwake(true); } };
  const end = () => { if (timer) void finish(doneSeconds(timer, Date.now()), false); else onClose(); };

  return (
    <div className="ui-stack" data-testid="meditation-guided">
      <div className="rt-head">
        <CloseButton onClick={() => { void keepAwake(false); onClose(); }} testId="guided-close" />
        <span className="ui-muted">{t('practice.min', { n: def?.minutes ?? 10 })}</span>
      </div>
      <Card className="ui-stack" data-testid="guided-steps">
        <div>
          <h2 className="ui-card__title" data-testid="guided-title">{t(`practice.meditation.type.${id}`)}</h2>
          <p className="ui-muted" data-testid="guided-what">{t(`practice.meditation.what.${id}`).split('\n')[0]}</p>
        </div>
        <div className="ui-muted">{t('practice.how')}</div>
        <ol className="ui-stack">
          {steps.map((s, k) => (
            <li key={k} style={{ fontWeight: k === stepIdx ? 700 : 400, opacity: k === stepIdx ? 1 : 0.65 }} onClick={() => setStepIdx(k)}>
              {s}
            </li>
          ))}
        </ol>
        {steps.length > 1 && (
          <div className="mind-vent__actions">
            <Button size="sm" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))} data-testid="guided-prev" aria-label="Previous step"><ChevronLeft className="nav-icon" aria-hidden="true" /></Button>
            <Button size="sm" disabled={stepIdx >= steps.length - 1} onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))} data-testid="guided-next" aria-label="Next step"><ChevronRight className="nav-icon" aria-hidden="true" /></Button>
          </div>
        )}
      </Card>
      <Card className="ui-stack" data-testid="guided-timer">
        <div className="mind-timer__clock" role="timer" aria-live="off" data-testid="guided-clock">{timer ? clock(remainingMs(timer, now)) : clock(totalSec * 1000)}</div>
        {!timer ? (
          <Button variant="primary" block onClick={start} data-testid="guided-start">{t('practice.start')}</Button>
        ) : (
          <div className="mind-vent__actions">
            <Button variant="primary" onClick={paused ? resume : pause} data-testid="guided-pause">{t(paused ? 'practice.resume' : 'practice.pause')}</Button>
            <Button onClick={end} data-testid="guided-end">{t('practice.end')}</Button>
          </div>
        )}
      </Card>
    </div>
  );
}

function PracticePage({ kind }: { kind: PracticeKind }) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const log = useLog('practiceLog');
  const [type, setType] = useState<string | undefined>();
  const [from, setFrom] = useState<{ id: string; sec: number; nonce: number } | undefined>();
  const top = useRef<HTMLDivElement>(null);
  const todayKey = dayKey();
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const [day, setDayState] = useState(validDay ?? todayKey);
  const setDay = (nextDay: string) => {
    setDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };
  const [adding, setAdding] = useState<DateKey | null>(null);
  const [open, setOpen] = useState<DateKey | null>(null);
  const [ask, setAsk] = useState<string | null>(null); // after a finished meditation: "Did it help?"
  const guided = kind === 'meditation' ? params.get('try') : null;
  const setGuided = (id: string | null) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id) next.set('try', id);
      else next.delete('try');
      return next;
    });
  };
  const tryIt = (id: string) => {
    setGuided(id);
  };
  if (guided && LEARN_TYPES.some((x) => x.id === guided)) {
    return <GuidedMethod id={guided} day={day} onClose={() => setGuided(null)} onLogged={() => setAsk(`meditation:${guided}`)} />;
  }
  return (
    <div ref={top} className="practice-page">
      <DaySwitcher day={day} today={todayKey} onChange={setDay} data-testid={`${kind}-day`} />
      <SortableStack pageId={`mind.${kind}`} className={GRID} testId={`mind-${kind}`} items={[
        { id: 'timer', node: <Timer kind={kind} type={type} setType={setType} bellOn from={from} day={day} onAdd={() => setAdding(day)} onLogged={(ty) => { if (kind === 'meditation') setAsk(ty ? `meditation:${ty}` : 'meditation'); }} /> },
        ...(ask ? [{ id: 'helped', node: <Card className="mind-care" data-testid="helped-card"><h2 className="ui-card__title">{t('care.helped.q')}</h2><HelpedAsk what={ask} onDone={() => setAsk(null)} /></Card> }] : []),
        ...(kind === 'cold' ? [] : [{ id: 'month', node: <Month kind={kind} items={log.items} onOpen={setOpen} /> }]),
        { id: 'learn', node: kind === 'meditation' ? <MeditationLearn items={log.items} onTry={tryIt} /> : <ColdLearn /> },
        { id: 'recent', node: <Recent kind={kind} items={log.items} /> },
      ]} />
      <AddSheet open={adding !== null} onClose={() => setAdding(null)} kind={kind} day={adding ?? day} />
      <DaySheet kind={kind} day={open} items={log.items} onClose={() => setOpen(null)} onAdd={(d) => { setOpen(null); setAdding(d); }} />
    </div>
  );
}
export function MindMeditate() { return <PracticePage kind="meditation" />; }
export function MindCold() { return <PracticePage kind="cold" />; }
