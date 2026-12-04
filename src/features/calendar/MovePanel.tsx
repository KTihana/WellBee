import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui';
import type { Occurrence } from '../../lib/calendar.ts';
import { shortDay, shift } from './dates.ts';
import { rescheduleOccurrence, useCalendarItems } from './hooks.ts';
import { TimeField, useSchedule } from './ScheduleFields.tsx';
import './strings.ts';

/** "Move this day": pick another date (tomorrow by default) and optionally a time. Only this occurrence moves; Undo in the toast. */
export function MovePanel({ occ, onClose, onCancel }: { occ: Occurrence; onClose: () => void; onCancel: () => void }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const [picked, setPicked] = useState<string | null>(null);
  // days of the next month where this item is already planned: a move there would duplicate it, so the default is the first free day
  const { occurrences } = useCalendarItems({ from: shift(occ.date, 1), to: shift(occ.date, 31) });
  const busy = new Set(occurrences.filter((o) => o.itemId === occ.itemId).map((o) => o.date));
  const date = picked ?? [...Array(31)].map((_, i) => shift(occ.date, i + 1)).find((d) => !busy.has(d)) ?? shift(occ.date, 1);
  const taken = date !== occ.date && occurrences.some((o) => o.itemId === occ.itemId && o.date === date);
  const [s, set] = useSchedule({});
  const go = () => {
    onClose();
    void rescheduleOccurrence(occ, date, s.time ? { time: s.time } : {}, t('calendar.moved', { date: shortDay(date, i18n.language) }));
  };
  return (
    <div className="cal-move" data-testid="move-panel">
      <div className="field">
        <label htmlFor={`${uid}-d`} className="field__label">{t('calendar.detail.moveTo')}</label>
        <input id={`${uid}-d`} type="date" className="ui-input field__input" value={date} onChange={(e) => e.target.value && setPicked(e.target.value)} data-testid="move-date" />
        {taken && <span className="ui-muted" data-testid="move-taken">{t('calendar.detail.taken')}</span>}
      </div>
      <TimeField s={s} set={set} />
      <div className="sheet__actions">
        <Button onClick={onCancel}>{t('calendar.detail.cancel')}</Button>
        <Button variant="primary" className="sheet__save" onClick={go} disabled={taken} data-testid="move-go">{t('calendar.detail.moveGo')}</Button>
      </div>
    </div>
  );
}
