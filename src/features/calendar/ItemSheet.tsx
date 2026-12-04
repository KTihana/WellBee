import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, Disclosure } from '../../components/ui';
import { guessType, overrideDiff, type Occurrence } from '../../lib/calendar.ts';
import type { CalendarItem, CalendarItemType, DateKey, RecurrenceRule, RoutineRepeat } from '../../lib/db/entities.ts';
import { logCreate, logService, logUpdate } from '../../lib/log';
import { isoWeekday, parseDate } from '../../lib/recurrence.ts';
import { isDaily, itemFromRoutine, ruleToRepeat } from '../../lib/routines.ts';
import { shortDay } from './dates.ts';
import { rescheduleOccurrence } from './hooks.ts';
import { createRoutine } from './routines.ts';
import { Choice, DurationField, KindField, ReminderField, RepeatField, TimeField, durationOf, remindOf, useSchedule, type Repeat } from './ScheduleFields.tsx';
import { Sheet } from './Sheet.tsx';
import './strings.ts';
import { routineLabel } from '../fitness/names.ts';

export const KINDS: CalendarItemType[] = ['workout', 'skincare', 'supplement', 'checkup', 'custom'];

interface Props { open: boolean; onClose: () => void; day: DateKey; item?: CalendarItem; /** the day being edited (repeating items: asks "Only this day / All days") */ occurrence?: Occurrence; onSaved?: (date: DateKey) => void }

/** Add / edit sheet. Only the title is up front; day, time, kind, repeat and notes sit behind "More". Kind is guessed from the title. */
export function ItemSheet({ open, onClose, day, item, occurrence, onSaved }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="item-sheet-title">
      <Form key={occurrence?.key ?? item?.id ?? 'new'} onClose={onClose} day={day} item={item} occurrence={occurrence} onSaved={onSaved} />
    </Sheet>
  );
}

function initialRepeat(r?: RecurrenceRule): { repeat: Repeat; days: number[]; interval: number; end: string } {
  if (!r || r.kind === 'once') return { repeat: 'none', days: [], interval: 2, end: '' };
  if (isDaily(r)) return { repeat: 'daily', days: [], interval: 2, end: r.endDate ?? '' };
  if (r.kind === 'everyNDays') return { repeat: 'every', days: [], interval: r.interval, end: r.endDate ?? '' };
  if (r.kind === 'weekdays') return { repeat: 'weekly', days: r.days, interval: 2, end: r.endDate ?? '' };
  return { repeat: 'weekly', days: [], interval: 2, end: r.endDate ?? '' }; // perWeek: edited as chosen days
}

function Form({ onClose, day, item, occurrence, onSaved }: Omit<Props, 'open'>) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const uid = useId();
  const init = initialRepeat(item?.recurrence);
  const shown = occurrence?.item ?? item; // what this day looks like (with "Only this day" changes)
  const repeating = !!item && !!occurrence && item.recurrence.kind !== 'once';
  const [title, setTitle] = useState(shown ? routineLabel(shown.routineId, shown.title) : '');
  const [date, setDate] = useState<DateKey>(occurrence?.date ?? item?.recurrence.startDate ?? day);
  const [scope, setScope] = useState<'one' | 'all' | null>(null);
  const [kind, setKind] = useState<CalendarItemType | undefined>(item?.type);
  const [end, setEnd] = useState(init.end);
  const [note, setNote] = useState(shown?.note ?? '');
  const [more, setMore] = useState(false);
  const [s, set] = useSchedule({ time: shown?.time, durationMin: shown?.durationMin, remindMin: item?.remindMin, repeat: init.repeat, days: init.days, interval: init.interval });

  const effectiveKind = kind ?? guessType(title);
  const weekday = isoWeekday(parseDate(date));

  // Repeating item: what changed decides "Only this day" (time, length, date) or "All days" (name, note, repeat, kind)
  const chDate = repeating && date !== occurrence!.date;
  const chText = repeating && (title.trim() !== shown!.title || (note.trim() || undefined) !== shown!.note);
  const chTimeDur = repeating && ((s.time || undefined) !== shown!.time || durationOf(s) !== shown!.durationMin);
  const chRemind = repeating && remindOf(s) !== item!.remindMin;
  const chStruct = repeating && (chRemind || s.repeat !== init.repeat || end !== init.end || effectiveKind !== item!.type
    || (s.repeat === 'weekly' && [...(s.days.length ? s.days : [weekday])].sort().join() !== [...(init.days.length ? init.days : [weekday])].sort().join()) || (s.repeat === 'every' && s.interval !== init.interval));
  const autoScope: 'one' | 'all' = chStruct ? 'all' : chDate ? 'one' : chText ? 'all' : 'one';
  const askScope = repeating && !chStruct && !chDate && (chText || chTimeDur);
  const effScope = chStruct ? 'all' : chDate ? 'one' : scope ?? autoScope;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    if (repeating && !chDate && !chText && !chTimeDur && !chStruct) { onClose(); return; } // nothing changed
    if (repeating && effScope === 'one') { // only this day: move / override this one occurrence, the series stays as it is
      await rescheduleOccurrence(occurrence!, date, overrideDiff(item!, { title: name, time: s.time || undefined, durationMin: durationOf(s), note: note.trim() || undefined }), t('calendar.sheet.updated'), true);
      onClose(); onSaved?.(date); return;
    }
    const startDate = repeating ? item!.recurrence.startDate : date; // all days: never shift the series start
    const days = (s.days.length ? s.days : [weekday]).slice().sort((a, b) => a - b);
    const endDate = end && end >= startDate ? end : undefined;
    const exceptions = item && 'exceptions' in item.recurrence ? item.recurrence.exceptions : undefined;
    const recurrence: RecurrenceRule = s.repeat === 'none' ? { kind: 'once', startDate }
      : s.repeat === 'daily' ? { kind: 'everyNDays', startDate, interval: 1, endDate, exceptions }
      : s.repeat === 'weekly' ? { kind: 'weekdays', startDate, days, endDate, exceptions }
        : { kind: 'everyNDays', startDate, interval: Math.max(1, Math.floor(s.interval) || 1), endDate, exceptions };
    const data = repeating
      ? { title: chText && title.trim() !== shown!.title ? name : item!.title, type: effectiveKind, time: chTimeDur ? s.time || undefined : item!.time, durationMin: chTimeDur ? durationOf(s) : item!.durationMin, note: (note.trim() || undefined) !== shown!.note ? note.trim() || undefined : item!.note, recurrence: chStruct ? recurrence : item!.recurrence, remindMin: remindOf(s) }
      : { title: name, type: effectiveKind, time: s.time || undefined, durationMin: durationOf(s), note: note.trim() || undefined, recurrence, remindMin: remindOf(s) };
    // keep the sheet open (and the typed text) if saving fails; the logging layer shows the error toast
    let ok: boolean;
    if (item) {
      ok = await logUpdate('calendarItems', item.id, data, t('calendar.sheet.updated'));
      if (ok && item.routineId) { // keep the routine's name and defaults in step with what was edited here
        const defaultRepeat: RoutineRepeat = ruleToRepeat(recurrence);
        await logService('routines').update(item.routineId, { name, kind: effectiveKind === 'checkup' || effectiveKind === 'haircare' ? 'custom' : effectiveKind, defaultTime: data.time, defaultDurationMin: data.durationMin, defaultRemindMin: data.remindMin, defaultRepeat, note: data.note }).catch(() => undefined);
      }
    } else if (effectiveKind === 'custom' && (kind === 'custom' || s.repeat !== 'none')) { // "Routine" (picked, or anything that repeats): a reusable routine, put on the calendar right away
      const routine = await createRoutine({ kind: 'custom', name, steps: [], defaultTime: data.time, defaultDurationMin: data.durationMin, defaultRemindMin: data.remindMin, defaultRepeat: ruleToRepeat(recurrence), note: data.note, source: 'user' });
      ok = !!routine && !!(await logCreate('calendarItems', { ...itemFromRoutine(routine, date), recurrence }, t('calendar.sheet.saved', { name })));
    } else {
      ok = !!(await logCreate('calendarItems', data, t('calendar.sheet.saved', { name })));
    }
    if (!ok) return;
    onClose();
    onSaved?.(date);
  };

  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="item-sheet-title" className="ui-card__title">{item ? t('calendar.sheet.editTitle') : t('calendar.sheet.newTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-t`} className="field__label">{t('calendar.sheet.title')}</label>
        <input id={`${uid}-t`} className="ui-input field__input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('calendar.sheet.titlePh')} autoFocus data-testid="cal-title" />
        {!more && <span className="ui-muted">{t('calendar.sheet.on', { date: shortDay(date, lang) })}{s.time ? ` · ${s.time}` : ''}</span>}
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="cal-more">{more ? t('calendar.sheet.less') : t('calendar.sheet.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <p className="ui-muted sheet__hint">{t('calendar.sheet.allOptional')}</p>
          <KindField kinds={KINDS} value={effectiveKind} labels={Object.fromEntries(KINDS.map((k) => [k, t(`calendar.kind.${k}`)]))} onPick={(k) => setKind(k as CalendarItemType)} testPrefix="kind" />
          <div className="field">
            <label htmlFor={`${uid}-d`} className="field__label">{t('calendar.sheet.date')}</label>
            <input id={`${uid}-d`} type="date" className="ui-input field__input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </div>
          <TimeField s={s} set={set} />
          <ReminderField s={s} set={set} />
          <RepeatField s={s} set={set} fallbackDay={weekday} />
          {s.repeat !== 'none' && (
            <div className="field">
              <label htmlFor={`${uid}-e`} className="field__label">{t('calendar.sheet.end')}</label>
              <input id={`${uid}-e`} type="date" className="ui-input field__input" value={end} min={date} onChange={(e) => setEnd(e.target.value)} />
            </div>
          )}
          <DurationField s={s} set={set} />
          <div className="field">
            <label htmlFor={`${uid}-n`} className="field__label">{t('calendar.sheet.note')}</label>
            <textarea id={`${uid}-n`} className="ui-input field__input field__input--area" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      )}
      {askScope && (
        <Choice label={t('calendar.sheet.scope')} cols={2} options={(['one', 'all'] as const).map((k) => ({ key: k, label: t(k === 'one' ? 'calendar.sheet.scopeOne' : 'calendar.sheet.scopeAll'), on: effScope === k, onPick: () => setScope(k), testId: `scope-${k}` }))} />
      )}
      <div className="sheet__actions">
        <Button type="submit" variant="primary" className="sheet__save" disabled={!title.trim()} data-testid="cal-save">{t('calendar.sheet.save')}</Button>
      </div>
    </form>
  );
}
