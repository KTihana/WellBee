import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { TFunction } from 'i18next';
import { Camera, Check, MoveRight, Pencil, SkipForward } from 'lucide-react';
import { Button, CloseButton, RemoveButton } from '../../components/ui';
import type { Occurrence } from '../../lib/calendar.ts';
import { logRemove } from '../../lib/log';
import { isDaily } from '../../lib/routines.ts';
import { PHOTO_ROUTE, photoAreaOfItem } from '../../lib/progressPhotos.ts';
import './photoStrings.ts';
import { setOccurrenceStatus } from './hooks.ts';
import { useRoutines } from './routines.ts';
import { RoutineDay } from './RoutineDay.tsx';
import { routineTarget } from './routineTarget.ts';
import { longDay, WEEKDAY_LETTERS } from './dates.ts';
import { MovePanel } from './MovePanel.tsx';
import { Sheet } from './Sheet.tsx';
import { StartButton, workoutFor } from '../live';
import { liftsLines } from '../../lib/live.ts';
import type { Workout } from '../../lib/db/entities.ts';
import { onLogChange } from '../../lib/log';
import '../live/strings.ts';
import './strings.ts';
import { exLabel, routineLabel } from '../fitness/names.ts';

interface Props { occ: Occurrence | null; onClose: () => void; onEdit: (o: Occurrence) => void }

/** Item detail: Done, Skip, Edit, Delete (with Undo toast). */
export function DetailSheet({ occ, onClose, onEdit }: Props) {
  return (
    <Sheet open={!!occ} onClose={onClose} labelledBy="cal-detail-title">
      {occ && <Body occ={occ} onClose={onClose} onEdit={onEdit} />}
    </Sheet>
  );
}

function repeatText(occ: Occurrence, t: TFunction, lang: 'en' | 'hr'): string | null {
  const r = occ.item.recurrence;
  if (isDaily(r)) return t('calendar.sheet.repeatsDaily');
  if (r.kind === 'weekdays') return t('calendar.sheet.repeatsOn', { days: [...r.days].sort().map((d) => t(`calendar.wd.${d - 1}`)).join(', ') });
  if (r.kind === 'everyNDays') return t('calendar.sheet.repeatsEvery', { n: r.interval });
  if (r.kind === 'monthly') return t('photoRem.every');
  if (r.kind === 'perWeek') return t('calendar.sheet.repeatsOn', { days: WEEKDAY_LETTERS[lang].join(' ') });
  return null;
}

function Body({ occ, onClose, onEdit }: { occ: Occurrence; onClose: () => void; onEdit: (o: Occurrence) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const { item, status } = occ;
  const navigate = useNavigate();
  const photoArea = photoAreaOfItem(item.id);
  const repeats = repeatText(occ, t, lang);
  const routine = useRoutines().routines.find((r) => r.id === item.routineId);
  const steps = routine?.steps ?? [];
  const target = routineTarget(item, routine);
  const day = target && target.kind !== 'steps' ? target : null; // a section's routine: its steps and ticks for this date
  const [lifts, setLifts] = useState<Workout | undefined>();
  useEffect(() => {
    if (item.type !== 'workout') return;
    const load = () => { void workoutFor(occ.itemId, occ.date).then(setLifts, () => setLifts(undefined)); };
    load();
    return onLogChange((st) => { if (st === 'workouts') load(); });
  }, [item.type, occ.itemId, occ.date]);
  const liftLines = lifts ? liftsLines(lifts, t('live.kg'), t('live.sec')) : [];
  const [moving, setMoving] = useState(false);
  const repeating = item.recurrence.kind !== 'once';
  const set = (s: 'done' | 'skipped') => { onClose(); void setOccurrenceStatus(occ.itemId, occ.date, status === s ? 'pending' : s); };
  return (
    <div className="sheet__body" data-testid="cal-detail">
      <div className="sheet__head">
        <h2 id="cal-detail-title" className="ui-card__title">{routineLabel(item.routineId, item.title)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="cal-detail__meta">
        <span className="ui-muted">{longDay(occ.date, lang)}{occ.time ? ` · ${occ.time}` : ` · ${t('calendar.allDay')}`}{item.durationMin ? ` · ${item.durationMin} min` : ''}</span>
        <span className="ui-muted"><span className="cal-occ__dot cal-occ__dot--inline" data-kind={item.type} aria-hidden="true" />{t(`calendar.kind.${item.type}`)}{repeats ? ` · ${repeats}` : ''}</span>
        {!day && steps.length > 0 && liftLines.length === 0 && <ol className="cal-detail__steps">{steps.map((st) => <li key={st.id}>{exLabel(st.title)}</li>)}</ol>}
        {liftLines.length > 0 && (
          <ul className="cal-detail__lifts" aria-label={t('calendar.detail.lifts')} data-testid="detail-lifts">{liftLines.map((l) => <li key={l.name}><b>{l.name}</b> {l.text}</li>)}</ul>
        )}
        {item.note && <p className="cal-detail__note">{item.note}</p>}
      </div>
      {day && <RoutineDay target={day} date={occ.date} routine={routine} onClose={onClose} />}
      {photoArea && <Button variant="primary" block onClick={() => { onClose(); navigate(PHOTO_ROUTE[photoArea]); }} data-testid="detail-photos"><Camera className="nav-icon" aria-hidden="true" />{t('photoRem.open')}</Button>}
      {status === 'pending' && <StartButton routineId={item.routineId} itemId={occ.itemId} date={occ.date} onGo={onClose} />}
      {moving ? <MovePanel occ={occ} onClose={onClose} onCancel={() => setMoving(false)} /> : (
        <>
          <div className="cal-detail__actions">
            <Button variant={status === 'done' ? 'secondary' : 'primary'} onClick={() => set('done')} data-testid="detail-done"><Check className="nav-icon" aria-hidden="true" />{t(status === 'done' ? 'calendar.detail.doneAgain' : 'calendar.detail.done')}</Button>
            <Button onClick={() => set('skipped')} data-testid="detail-skip"><SkipForward className="nav-icon" aria-hidden="true" />{t(status === 'skipped' ? 'calendar.detail.skippedAgain' : repeating ? 'calendar.detail.skipDay' : 'calendar.detail.skip')}</Button>
          </div>
          {repeating && <div className="cal-detail__actions"><Button onClick={() => setMoving(true)} data-testid="detail-move"><MoveRight className="nav-icon" aria-hidden="true" />{t('calendar.detail.moveDay')}</Button></div>}
          <div className="sheet__actions">
            <RemoveButton onClick={() => { onClose(); void logRemove('calendarItems', occ.itemId, t('calendar.sheet.removed', { name: routineLabel(item.routineId, item.title) })); }} data-testid="detail-delete" />
            <Button className="sheet__save" onClick={() => onEdit(occ)} data-testid="detail-edit"><Pencil className="nav-icon" aria-hidden="true" />{t('calendar.detail.edit')}</Button>
          </div>
        </>
      )}
    </div>
  );
}
