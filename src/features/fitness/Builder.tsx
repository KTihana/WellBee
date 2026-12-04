import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Button, Card, ConfirmSheet, SectionHeader } from '../../components/ui';
import type { Routine } from '../../lib/db/entities.ts';
import { lastSets } from '../../lib/live.ts';
import { TOAST_MS, useToast } from '../../lib/log';
import { AddToCalendarButton, createRoutine, updateRoutine } from '../calendar';
import { weekdayNumbers } from './busy.ts';
import { ExerciseAdd } from './ExerciseAdd.tsx';
import { ExerciseRows } from './ExerciseRows.tsx';
import { routineFromRows, type Row } from './exerciseRows.ts';
import { useFitnessData } from './hooks.ts';
import { suggestDays } from './ScheduleSheet.tsx';
import './strings.ts';

/** New routine (#/fitness/routine/new): a name, exercises (one search, quick starts, suggestions), Save. Saved routines are edited right on their card in the Plan tab. */
export default function Builder() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const data = useFitnessData();
  const [name, setName] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [made, setMade] = useState<Routine | undefined>(); // the routine this screen created (further saves update it)
  const [saving, setSaving] = useState(false);
  const [confirmBack, setConfirmBack] = useState(false);
  const dirty = !made && (name.trim().length > 0 || rows.length > 0);
  const goBack = () => navigate({ pathname: '/fitness/routines', search });
  const back = () => { if (dirty) setConfirmBack(true); else goBack(); };

  /** Remove an exercise with the app's one pattern: gone at once, Undo toast puts it back where it was. */
  const removeRow = (rid: string) => {
    const prev = rows;
    setRows((cur) => cur.filter((x) => x.id !== rid));
    useToast.getState().show(t('log.removed'), { expiresAt: Date.now() + TOAST_MS, undo: async () => { setRows(prev); return true; } });
  };
  const patch = (rid: string, p: Partial<Row>) => setRows((cur) => cur.map((r) => (r.id === rid ? { ...r, ...p } : r)));

  /** Save the routine (create it the first time). `forCalendar`: a new routine gets the suggested days (fewest sessions already) instead of one-off. */
  const persist = async (forCalendar = false): Promise<Routine | undefined> => {
    if (saving) return undefined;
    setSaving(true);
    const title = name.trim() || t('fit.builder.defaultName');
    const body = routineFromRows(rows);
    try {
      if (made) { const ok = await updateRoutine(made, { name: title, ...body }); return ok ? { ...made, name: title, ...body } : undefined; }
      const created = await createRoutine({ name: title, ...body, defaultTime: '17:30', defaultRepeat: forCalendar ? { kind: 'weekdays', days: suggestDays(weekdayNumbers(data.onCalendar), 2) } : { kind: 'none' }, source: 'user' });
      if (created) setMade(created);
      return created;
    } finally { setSaving(false); }
  };
  const save = async () => { if (await persist()) goBack(); };

  return (
    <>
      <div className="fit-builder__top">
        <Button type="button" variant="secondary" size="sm" onClick={back} data-testid="fit-builder-back">
          <ChevronLeft className="nav-icon" aria-hidden="true" />
          {t('nav.fitness')}
        </Button>
      </div>
      <SectionHeader eyebrow={t('nav.fitness')} title={t('fit.builder.title')} />
      <div className="fit-builder" data-testid="fit-builder">
        <Card className="fit-name">
          <label className="sr-only" htmlFor="fit-name">{t('fit.builder.name')}</label>
          <input id="fit-name" className="fit-name__input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('fit.builder.namePh')} data-testid="fit-routine-name" autoComplete="off" />
        </Card>

        {rows.length > 0 && (
          <Card className="fit-exlist" data-testid="fit-exlist">
            <ExerciseRows rows={rows} onPatch={patch} onRemove={removeRow} lastOf={(title) => lastSets(data.workouts, title)} />
            <AddToCalendarButton routine={made} create={async () => (rows.length ? persist(true) : undefined)} testId="fit-schedule" />
          </Card>
        )}

        <Card className="ui-stack fit-adds">
          <ExerciseAdd suggest rows={rows} workouts={data.workouts} onAdd={(add, starter) => { setRows((cur) => [...cur, ...add]); if (starter && !name.trim()) setName(t(`fit.builder.starter.${starter}`)); }} />
        </Card>

        <div className="fit-actions">
          <Button variant="primary" className="fit-actions__save" onClick={() => void save()} disabled={saving} data-testid="fit-save">{t('fit.builder.save')}</Button>
        </div>
      </div>
      {confirmBack && (
        <ConfirmSheet
          testId="fit-discard-sheet"
          title={t('common.discardTitle', { defaultValue: 'Discard this routine?' })}
          text={t('common.discardText', { defaultValue: 'Your unsaved changes will be lost.' })}
          cancelLabel={t('common.keepEditing', { defaultValue: 'Keep editing' })}
          confirmLabel={t('common.discard', { defaultValue: 'Discard' })}
          onCancel={() => setConfirmBack(false)}
          onConfirm={() => { setConfirmBack(false); goBack(); }}
        />
      )}
    </>
  );
}

/** Old links to the edit page (#/fitness/routine/<id>) land on the Plan tab, where the routine is edited on its card. */
export function RoutineRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/fitness/plan', search }} replace />;
}
