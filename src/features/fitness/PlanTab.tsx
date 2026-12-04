import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Check, ChevronLeft, ChevronRight, ChevronRight as Go, Minus, Plus } from 'lucide-react';
import { Button, Card, Chip, CloseButton, Segmented, SortableStack, TickMark } from '../../components/ui';
import { PlanAiCard } from '../routine/PlanAiCard.tsx';
import type { Occurrence } from '../../lib/calendar.ts';
import { weekStart } from '../../lib/calendar.ts';
import type { DateKey, Routine } from '../../lib/db/entities.ts';
import { addDays } from '../../lib/recurrence.ts';
import { setOccurrenceStatus } from '../calendar/hooks.ts';
import { dayNum, shift } from '../calendar/dates.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { useHasDraft } from '../live/session.ts';
import { tickExercise } from './actions.ts';
import { previewFit, type DayEntry, type DayModel } from './dayModel.ts';
import { useWeek, useWeekGoal } from './weekGoal.ts';
import { rowsOf, dayStatus } from './exerciseRows.ts';
import { ExerciseRows } from './ExerciseRows.tsx';
import type { FitnessData } from './hooks.ts';
import { useStartRoutine } from './Hero.tsx';
import { exLabel, routineLabel } from './names.ts';
import { applyOps } from './weekActions.ts';
import { planMove, planSetDay, weekDays, type Scope } from './weekPlan.ts';
import './strings.ts';
import './weekStrings.ts';

const loc = (lang: string) => (lang === 'hr' ? 'hr-HR' : 'en-GB');
const dateLabel = (d: DateKey, lang: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(loc(lang), o);

/** Move one workout to another day (the target keeps what it has). Follows the workout to its new day. */
function MoveSheet({ entry, day, data, byDay, onClose, onMoved }: { entry: DayEntry; day: DateKey; data: FitnessData; byDay: Map<DateKey, DayModel>; onClose: () => void; onMoved: (to: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const targets = Array.from({ length: 14 }, (_, i) => addDays(data.today, i)).filter((d) => d !== day);
  const go = async (to: DateKey) => { onClose(); onMoved(to); if (entry.occ) await applyOps(planMove({ occ: entry.occ, to, scope: 'week' })); };
  return (
    <div className="sheet__body" data-testid="fit-move">
      <div className="sheet__head"><h2 id="fit-pw-title" className="ui-card__title">{t('fit.pw.moveTo', { name: routineLabel(entry.routine.id, entry.routine.name) })}</h2><CloseButton onClick={onClose} /></div>
      <div className="ui-chips">
        {targets.map((d) => (
          <Chip key={d} disabled={byDay.get(d)?.entries.some((e) => e.routine.id === entry.routine.id && e.state !== 'skipped')} onClick={() => void go(d)} data-testid="fit-move-to">
            {dateLabel(d, i18n.language, { weekday: 'short', day: 'numeric' })}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/** Plan a workout on a day: pick the routine, just this day or every week. */
function PlanSheet({ day, data, onClose }: { day: DateKey; data: FitnessData; onClose: () => void }) {
  const { t } = useTranslation();
  const [scope, setScope] = useState<Scope>('week');
  const choose = async (r: Routine) => { onClose(); await applyOps(planSetDay({ day, choice: r, scope, occs: [], itemOf: (id) => data.onCalendar.get(id) })); };
  return (
    <div className="sheet__body" data-testid="fit-plan-day">
      <div className="sheet__head"><h2 id="fit-pw-title" className="ui-card__title">{t('fit.pw.planTitle')}</h2><CloseButton onClick={onClose} /></div>
      <Segmented label={t('fit.pw.scope')} value={scope} onChange={setScope} options={[{ value: 'week', label: t('fit.pw.thisDay'), testId: 'fit-scope-week' }, { value: 'every', label: t('fit.pw.everyWeek'), testId: 'fit-scope-every' }]} />
      <div className="ui-chips" role="group" aria-label={t('fit.pw.routine')}>
        {data.routines.map((r) => <Chip key={r.id} onClick={() => void choose(r)} data-testid="fit-plan-pick">{routineLabel(r.id, r.name)}</Chip>)}
      </div>
    </div>
  );
}

/** One workout on the selected day: name · minutes, a one-line preview, and Start / Move / Skip. A past day lists its exercises with ticks. */
function Entry({ entry, day, data, onMove }: { entry: DayEntry; day: DateKey; data: FitnessData; onMove: () => void }) {
  const { t } = useTranslation();
  const start = useStartRoutine();
  const { routine: r, occ, state } = entry;
  const draft = useHasDraft(occ?.itemId ?? '', day);
  const rows = useMemo(() => rowsOf(r), [r]);
  const isToday = day === data.today, past = day < data.today;
  const status = useMemo(() => dayStatus(rows, data.workouts, r.id, day), [rows, data.workouts, r.id, day]);
  const name = routineLabel(r.id, r.name);
  const min = r.defaultDurationMin;
  const skip = () => occ && applyOps([{ kind: 'skip', occ }]);
  const unskip = () => occ && setOccurrenceStatus(occ.itemId, occ.date, 'pending');
  return (
    <div className="fit-entry" data-testid="fit-entry" data-state={state} data-routine={name}>
      <div className="fit-entry__head">
        <b className="fit-entry__name">{name}</b>
        {state === 'skipped' ? <span className="ui-muted fit-entry__meta" data-testid="fit-entry-skipped">{t('fit.pw.skipped')}</span> : min ? <span className="ui-muted fit-entry__meta">{t('fit.recent.min', { n: min })}</span> : null}
      </div>
      {state !== 'skipped' && (past
        ? <ExerciseRows rows={rows} plain status={status} onTick={(row, on) => void tickExercise(r, row, day, on, data.workouts)} onPatch={() => undefined} onRemove={() => undefined} lastOf={() => undefined} />
        : <p className="ui-muted fit-entry__preview" data-testid="fit-preview">{previewFit(rows, exLabel)}</p>)}
      <div className="fit-entry__actions">
        {state === 'skipped' && occ && <Button onClick={() => void unskip()} data-testid="fit-unskip">{t('fit.pw.unskip')}</Button>}
        {state === 'done' && isToday && <span className="fit-entry__done" data-testid="fit-entry-done"><TickMark />{t('fit.pw.done')}</span>}
        {isToday && state !== 'done' && state !== 'skipped' && (
          <Button variant="primary" className="fit-entry__start" onClick={() => void start(r, data.today, occ ? { itemId: occ.itemId, date: occ.date } : undefined)} data-testid="fit-entry-start">
            {t(draft ? 'live.continue' : 'fit.start')}
          </Button>
        )}
        {!past && state !== 'done' && state !== 'skipped' && occ && <Button onClick={onMove} data-testid="fit-entry-move">{t('fit.pw.move')}</Button>}
        {state !== 'done' && state !== 'skipped' && occ && <Button onClick={() => void skip()} data-testid="fit-entry-skip">{t('fit.pw.skip')}</Button>}
      </div>
    </div>
  );
}

/** Week strip: ‹ 9 – 15 Nov › over seven equal day cells. Under each, a dot for a planned workout, a tick when done, a hollow dot when skipped, nothing for rest. */
function Strip({ week, sel, today, onSel, onShift }: { week: DayModel[]; sel: DateKey; today: DateKey; onSel: (d: DateKey) => void; onShift: (dir: -1 | 1) => void }) {
  const { t, i18n } = useTranslation();
  const wd = t('fit.pw.wd', { returnObjects: true }) as string[];
  const range = `${dateLabel(week[0].day, i18n.language, { day: 'numeric', month: 'short' })} – ${dateLabel(week[6].day, i18n.language, { day: 'numeric', month: 'short' })}`;
  const what = (d: DayModel) => (d.mark === 'rest' ? t('fit.pw.markRest') : d.mark === 'done' ? t('fit.pw.markDone') : d.mark === 'skipped' ? t('fit.pw.markSkipped') : d.entries.map((e) => routineLabel(e.routine.id, e.routine.name)).join(', '));
  return (
    <Card className="ui-stack cal cal-month fit-strip" data-testid="fit-strip">
      <div className="day-switcher cal-step">
        <button type="button" className="day-switcher__btn" aria-label={t('fit.pw.prev')} onClick={() => onShift(-1)} data-testid="fit-prev"><ChevronLeft className="nav-icon" aria-hidden="true" /></button>
        <span className="day-switcher__label cal-step__label" aria-live="polite" data-testid="fit-switch-label">{range}</span>
        <button type="button" className="day-switcher__btn" aria-label={t('fit.pw.next')} onClick={() => onShift(1)} data-testid="fit-next"><ChevronRight className="nav-icon" aria-hidden="true" /></button>
      </div>
      <div className="cal-grid fit-strip__grid" role="group" aria-label={range}>
        {week.map((d, i) => (
          <button key={d.day} type="button" className={`cal-cell fit-cell${d.day === today ? ' cal-cell--today' : ''}${d.day === sel ? ' cal-cell--sel' : ''}`} aria-pressed={d.day === sel}
            data-testid="fit-cell" data-day={d.day} data-mark={d.mark} aria-label={t('fit.pw.dayAria', { day: dateLabel(d.day, i18n.language, { weekday: 'long', day: 'numeric', month: 'short' }), what: what(d) })} onClick={() => onSel(d.day)}>
            <span className="cal-cell__wd">{wd[i]}</span>
            <span className="cal-cell__num">{dayNum(d.day)}</span>
            <span className="fit-mark" data-mark={d.mark} aria-hidden="true">{d.mark === 'done' && <Check className="fit-mark__check" />}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

/** Plan: a week strip with one day card under it (that day's workouts and what to do with them), the weekly goal, and the next workout. */
export function PlanTab({ data }: { data: FitnessData }) {
  const { t, i18n } = useTranslation();
  const [sel, setSel] = useState<DateKey>(data.today);
  const [moving, setMoving] = useState<DayEntry | null>(null);
  const [planning, setPlanning] = useState(false);
  const days = weekDays(weekStart(sel));
  const week = useWeek(data, days);
  const model = week.find((d) => d.day === sel) ?? week[0];
  const byDay = new Map(week.map((d) => [d.day, d]));

  // the goal row is about the real current week
  const { goal, setGoal, done } = useWeekGoal(data);

  const n = data.next;
  const nextOn = n?.itemId && n.date !== sel ? n : null;
  const past = sel < data.today;
  const title = sel === data.today ? t('fit.pw.today') : dateLabel(sel, i18n.language, { weekday: 'long', day: 'numeric', month: 'short' });
  return (
    <>
      <SortableStack pageId="fitness.plan" className="fit-cols" testId="fit-plan" items={[
        { id: 'plan-ai', node: <PlanAiCard domain="fitness" /> },
        { id: 'strip', node: (
        <Strip week={week} sel={sel} today={data.today} onSel={setSel} onShift={(dir) => setSel(shift(sel, dir * 7))} />
        ) },
        { id: 'day', node: (
        <Card className="ui-stack fit-daycard" data-testid="fit-daycard" data-day={sel}>
          <h2 className="ui-card__title" data-testid="fit-daytitle">{title}</h2>
          {model.entries.length === 0 ? (
            <div className="fit-entry fit-rest" data-testid="fit-restday">
              <div className="fit-entry__head"><b className="fit-entry__name">{t('fit.pw.restDay')}</b></div>
              <p className="ui-muted fit-entry__preview">{t(past ? 'fit.pw.nothingDone' : 'fit.pw.nothing')}</p>
              {data.routines.length > 0 && !past && <div className="fit-entry__actions"><Button variant="primary" onClick={() => setPlanning(true)} data-testid="fit-plan-add"><Plus className="nav-icon" aria-hidden="true" />{t('fit.pw.planOne')}</Button></div>}
              {data.routines.length === 0 && !past && <Link className="ui-btn ui-btn--primary" to="/fitness/routines" data-testid="fit-plan-add"><Plus className="nav-icon" aria-hidden="true" />{t('fit.pw.planOne')}</Link>}
            </div>
          ) : model.entries.map((e) => <Entry key={e.routine.id} entry={e} day={sel} data={data} onMove={() => setMoving(e)} />)}
        </Card>
        ) },
        { id: 'goal', node: (
        <Card className="fit-goal" data-testid="fit-goal">
          <div className="fit-goal__what">
            <h2 className="ui-card__title">{t('fit.pw.thisWeek')}</h2>
            <div className="fit-goal__big" data-testid="fit-week-line">{t(goal ? 'fit.pw.bigOf' : 'fit.pw.bigNone', { n: done, goal })}</div>
          </div>
          <span className="fit-goal__stepper" role="group" aria-label={t('fit.pw.goal')}>
            <button type="button" className="icon-btn" aria-label="−" disabled={goal <= 0} onClick={() => setGoal(goal - 1)} data-testid="goal-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
            <b className="fit-goal__val" data-testid="goal-val">{goal ? t('fit.pw.goalN', { n: goal }) : '–'}</b>
            <button type="button" className="icon-btn" aria-label="+" disabled={goal >= 7} onClick={() => setGoal(goal + 1)} data-testid="goal-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
          </span>
        </Card>
        ) },
        ...(nextOn ? [{ id: 'next', node: (
          <Card className="fit-next" data-testid="fit-nextup">
            <button type="button" className="fit-next__btn" onClick={() => setSel(nextOn.date)} data-testid="fit-nextup-go">
              <span className="fit-next__what"><span className="ui-muted">{t('fit.pw.nextUp')}</span><b>{t('fit.pw.nextLine', { day: dateLabel(nextOn.date, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }), name: routineLabel(nextOn.routine.id, nextOn.routine.name) })}</b></span>
              <Go className="nav-icon" aria-hidden="true" />
            </button>
          </Card>
        ) }] : []),
      ]} />
      <Sheet open={!!moving} onClose={() => setMoving(null)} labelledBy="fit-pw-title">{moving && <MoveSheet entry={moving} day={sel} data={data} byDay={byDay} onClose={() => setMoving(null)} onMoved={setSel} />}</Sheet>
      <Sheet open={planning} onClose={() => setPlanning(false)} labelledBy="fit-pw-title">{planning && <PlanSheet day={sel} data={data} onClose={() => setPlanning(false)} />}</Sheet>
    </>
  );
}
