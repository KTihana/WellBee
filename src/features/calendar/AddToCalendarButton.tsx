import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Check, Pencil } from 'lucide-react';
import type { CalendarItem, Routine } from '../../lib/db/entities.ts';
import { dayKey } from '../water/water.ts';
import { itemFromRoutine } from '../../lib/routines.ts';
import { shortDay } from './dates.ts';
import { ItemSheet } from './ItemSheet.tsx';
import { putOnCalendar, takeOffCalendar, useRoutines } from './routines.ts';
import { whenText, type WhenLabels } from './when.ts';
import './strings.ts';
import './photoStrings.ts';

/** Labels for `whenText` in the current language. */
export function useWhenLabels(): WhenLabels {
  const { t, i18n } = useTranslation();
  return { wd: [0, 1, 2, 3, 4, 5, 6].map((i) => t(`calendar.wd.${i}`)), daily: t('routines.daily'), every: (n) => t('routines.every', { n }), day: (d) => shortDay(d, i18n.language).replace(/ /g, '\u00a0'), perWeek: (n) => t('routines.perWeek', { count: n }), monthly: t('photoRem.every') };
}

interface Props {
  /** the routine this button schedules (when it already exists) */
  routine?: Routine;
  /** for a suggestion that is not a routine yet: makes it (the button then puts it on the calendar) */
  create?: () => Promise<Routine | undefined>;
  /** what adding will do, shown before it is added (defaults to the routine's own days and time) */
  draft?: Pick<Routine, 'defaultRepeat' | 'defaultTime'>;
  testId?: string;
}

/** The look and behaviour of the one add-to-calendar control, for any thing that has a calendar item (a routine, a check-up). */
export function AddToCalendarToggle({ item, when, loading, onAdd, onRemove, testId, quiet }: { /** no date text beside the button (the page already says the day) */ quiet?: boolean; item?: CalendarItem; when: string; loading?: boolean; onAdd: () => Promise<unknown>; onRemove: (item: CalendarItem) => Promise<unknown>; testId?: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const toggle = async () => {
    if (busy || loading) return;
    setBusy(true);
    try { if (item) await onRemove(item); else await onAdd(); } finally { setBusy(false); }
  };
  const on = !!item;
  return (
    <div className="atc" data-testid={testId ?? 'atc'} data-on={on ? 'yes' : 'no'}>
      <button type="button" className={`routine-toggle atc__btn${on ? ' routine-toggle--on' : ''}`} aria-pressed={on} disabled={loading || busy} onClick={() => void toggle()} data-testid="atc-toggle">
        {on ? <Check className="routine-toggle__check" aria-hidden="true" /> : <CalendarPlus className="routine-toggle__check" aria-hidden="true" />}
        <span className="atc__label">
          <span className={on ? 'atc__ghost' : ''}>{t('calendar.atc.add')}</span>
          <span className={on ? '' : 'atc__ghost'}>{t('calendar.atc.in')}</span>
        </span>
      </button>
      <span className={`ui-muted atc__when${quiet ? ' atc__when--quiet' : ''}`} data-testid="atc-when" hidden={quiet}>{on ? when : t('calendar.atc.proposal', { when })}</span>
      {!quiet && (
        <button type="button" className="atc__change" disabled={!on} aria-hidden={!on} tabIndex={on ? 0 : -1} onClick={() => setEditing(true)} aria-label={t('calendar.atc.change')} data-testid="atc-change">
          <Pencil className="routine-toggle__check" aria-hidden="true" />
        </button>
      )}
      {item && <ItemSheet open={editing} onClose={() => setEditing(false)} day={item.recurrence.startDate} item={item} />}
    </div>
  );
}

/** The add-to-calendar control of a routine. Not added: the days it will use. Added: "In calendar" and when; tap again = take it off (Undo). State comes from the calendar store. */
export function AddToCalendarButton({ routine, create, draft, testId }: Props) {
  const labels = useWhenLabels();
  const { routines, onCalendar, loading } = useRoutines();
  const live = routine ? routines.find((r) => r.id === routine.id) ?? routine : undefined;
  const item = live ? onCalendar.get(live.id) : undefined;
  const src = live ?? draft;
  const when = item ? whenText(item.recurrence, item.time, item.recurrence.startDate, labels) : whenText(src?.defaultRepeat ?? { kind: 'none' }, src?.defaultTime, dayKey(), labels);
  return (
    <AddToCalendarToggle item={item} when={when} loading={loading} testId={testId} onRemove={(it) => takeOffCalendar(it)}
      onAdd={async () => { const r = live ?? await create?.(); if (r) await putOnCalendar(r, dayKey(), labels); }} />
  );
}

export { itemFromRoutine };
