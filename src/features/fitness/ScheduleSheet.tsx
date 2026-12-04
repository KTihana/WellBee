import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton } from '../../components/ui';
import type { CalendarItem, Routine, RoutineRepeat } from '../../lib/db/entities.ts';
import { isoWeekday, parseDate } from '../../lib/recurrence.ts';
import { isDaily, ruleToRepeat } from '../../lib/routines.ts';
import { RepeatField, TimeField, useSchedule, type Repeat, type Schedule } from '../calendar/ScheduleFields.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { AddToCalendarButton } from '../calendar';
import { dayKey } from '../water/water.ts';
import { scheduleRoutine } from './actions.ts';
import './strings.ts';
import { routineLabel } from './names.ts';

/** ISO weekdays for a new routine: the days with the fewest sessions already, in the order Mon, Wed, Fri, Tue, Thu, Sat, Sun. */
export function suggestDays(busy: number[], n = 2): number[] {
  const load = (d: number) => busy.filter((b) => b === d).length;
  const order = [1, 3, 5, 2, 4, 6, 7].sort((a, b) => load(a) - load(b));
  return order.slice(0, n).sort((a, b) => a - b);
}

function toSchedule(r?: RoutineRepeat, busy: number[] = []): { repeat: Repeat; days: number[]; interval: number } {
  if (!r || r.kind === 'none') return { repeat: 'weekly', days: suggestDays(busy), interval: 2 };
  if (isDaily(r)) return { repeat: 'daily', days: [], interval: 2 };
  if (r.kind === 'weekdays') return { repeat: 'weekly', days: r.days, interval: 2 };
  return { repeat: 'every', days: [], interval: r.interval };
}
const repeatOf = (s: Schedule, fallbackDay: number): RoutineRepeat => {
  const days = (s.days.length ? s.days : [fallbackDay]).slice().sort((a, b) => a - b);
  return s.repeat === 'weekly' ? { kind: 'weekdays', days } : s.repeat === 'daily' ? { kind: 'everyNDays', interval: 1 } : s.repeat === 'every' ? { kind: 'everyNDays', interval: s.interval } : { kind: 'none' };
};

interface Props { open: boolean; onClose: () => void; routine?: Routine; linked?: CalendarItem; /** ISO weekdays other fitness routines already use */ busy: number[] }

/** Schedule: the days and time are already suggested (the days with the fewest sessions, 17:30); one tap on Save puts it on the Calendar. */
export function ScheduleSheet({ open, onClose, routine, linked, busy }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="fit-sched-title">
      {routine && <Form key={routine.id} onClose={onClose} routine={routine} linked={linked} busy={busy} />}
    </Sheet>
  );
}

function Form({ onClose, routine, linked, busy }: Omit<Props, 'open'> & { routine: Routine }) {
  const { t } = useTranslation();
  const uid = useId();
  const today = dayKey();
  const [s, set] = useSchedule({ time: linked?.time ?? routine.defaultTime ?? '17:30', durationMin: routine.defaultDurationMin, ...toSchedule(linked ? ruleToRepeat(linked.recurrence) : routine.defaultRepeat, busy) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await scheduleRoutine(routine, { defaultTime: s.time || undefined, defaultRepeat: repeatOf(s, isoWeekday(parseDate(today))) }, linked);
    if (ok) onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} aria-labelledby={`${uid}-t`}>
      <div className="sheet__head">
        <h2 id="fit-sched-title" className="ui-card__title">{t('fit.sched.title', { name: routineLabel(routine.id, routine.name) })}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <TimeField s={s} set={set} />
      <RepeatField s={s} set={set} fallbackDay={isoWeekday(parseDate(today))} />
      <div className="sheet__actions">
        {linked && <AddToCalendarButton routine={routine} testId="fit-unschedule" />}
        <Button type="submit" variant="primary" className="sheet__save" data-testid="fit-sched-save">{t('calendar.sheet.save')}</Button>
      </div>
    </form>
  );
}
