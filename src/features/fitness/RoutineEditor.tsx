import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { Button, Card, RemoveButton, useCardOrder } from '../../components/ui';
import type { Routine } from '../../lib/db/entities.ts';
import { lastSets } from '../../lib/live.ts';
import { TOAST_MS, useToast } from '../../lib/log';
import { useCardOrders } from '../../store/cardOrder.ts';
import { AddToCalendarButton, removeRoutine, updateRoutine } from '../calendar';
import { ExerciseAdd } from './ExerciseAdd.tsx';
import { ExerciseRows } from './ExerciseRows.tsx';
import { dayStatus, doneCount, editPatch, reorderRows, routineFromRows, rowsOf, tickAction, type Row } from './exerciseRows.ts';
import type { FitnessData } from './hooks.ts';
import { useStartRoutine } from './Hero.tsx';
import { tickExercise } from './actions.ts';
import './strings.ts';
import { routineLabel } from './names.ts';

const SAVE_MS = 600;

/**
 * A saved routine, edited right on its card: tap the name to rename, tap an exercise to change sets / reps / kg / rest or remove it (Undo), hold and drag to reorder,
 * search to add, tick an exercise to log it for today. Everything saves by itself (no Save button); a ready-made routine becomes hers on the first edit.
 */
export function RoutineEditor({ r, data, onEdited, compact, day }: { r: Routine; data: FitnessData; onEdited?: (id: string) => void; /** today's workout: rows, ticks and Start only */ compact?: boolean; day?: string }) {
  const { t } = useTranslation();
  const start = useStartRoutine();
  const linked = data.onCalendar.get(r.id);
  const targetDay = day ?? data.today;
  const [rows, setRows] = useState<Row[]>(() => rowsOf(r));
  const [name, setName] = useState(() => routineLabel(r.id, r.name));
  const latest = useRef({ rows, name }); latest.current = { rows, name };
  const timer = useRef<number | undefined>(undefined);
  const dirty = useRef(false);

  /** Write what is on the card now. */
  const flush = async () => {
    window.clearTimeout(timer.current); timer.current = undefined;
    if (!dirty.current) return;
    dirty.current = false;
    const { rows: rs, name: nm } = latest.current;
    const title = nm.trim() || routineLabel(r.id, r.name);
    onEdited?.(r.id);
    await updateRoutine(r, editPatch(r, { name: title, ...routineFromRows(rs) }), linked);
  };
  const later = () => { dirty.current = true; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => void flush(), SAVE_MS); };
  const now = () => { dirty.current = true; void flush(); };
  const flushRef = useRef(flush); flushRef.current = flush;
  useEffect(() => () => { void flushRef.current(); }, []);

  // changes from elsewhere (another device, Undo) show up when nothing of hers is waiting to be saved
  const theirs = JSON.stringify(rowsOf(r).map((x) => ({ ...x, id: x.id })));
  const mine = JSON.stringify(rowsOf({ ...r, ...routineFromRows(rows) }));
  useEffect(() => { if (!dirty.current && theirs !== mine) setRows(rowsOf(r)); }, [theirs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dirty.current && document.activeElement?.id !== `fit-rn-${r.id}`) setName(routineLabel(r.id, r.name)); }, [r.name, r.id]);

  const patch = (rid: string, p: Partial<Row>) => { setRows((cur) => cur.map((x) => (x.id === rid ? { ...x, ...p } : x))); later(); };
  const removeRow = (rid: string) => {
    const prev = rows;
    setRows((cur) => cur.filter((x) => x.id !== rid)); now();
    useToast.getState().show(t('log.removed'), { expiresAt: Date.now() + TOAST_MS, undo: async () => { setRows(prev); latest.current = { ...latest.current, rows: prev }; now(); return true; } });
  };
  const add = (more: Row[]) => { setRows((cur) => [...cur, ...more]); now(); };

  // drag order: the card stack keeps it per page id; it starts from the saved order each time and is written back into the steps
  const pageId = `fitness.routine.${r.id}`;
  useLayoutEffect(() => { useCardOrders.getState().reset(pageId); return () => useCardOrders.getState().reset(pageId); }, [pageId]);
  const ids = useMemo(() => rows.map((x) => x.id), [rows]);
  const { order, custom } = useCardOrder(pageId, ids);
  useEffect(() => {
    if (!custom || order.join('|') === ids.join('|') || order.length !== ids.length) return;
    setRows((cur) => reorderRows(cur, order)); now();
  }, [order]); // eslint-disable-line react-hooks/exhaustive-deps

  // today: which exercises are done
  const status = useMemo(() => dayStatus(rows, data.workouts, r.id, targetDay), [rows, data.workouts, r.id, targetDay]);
  const done = doneCount(status);
  const tick = (row: Row, on: boolean) => tickExercise(r, row, targetDay, on, data.workouts);
  const go = async () => { await flush(); void start({ ...r, name: name.trim() || r.name, ...routineFromRows(latest.current.rows) }, targetDay); };

  return (
    <Card className="ui-stack fit-card fit-routine" data-testid="fit-routine-card" data-routine={routineLabel(r.id, r.name)}>
      <div className="fit-routine__head">
        <input id={`fit-rn-${r.id}`} className="fit-routine__name" value={name} onChange={(e) => { setName(e.target.value); later(); }} onBlur={() => void flush()} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          aria-label={t('fit.builder.name')} autoComplete="off" data-testid="fit-routine-rename" />
        {done > 0 && <span className="ui-muted fit-routine__today" data-testid="fit-today-done">{t('fit.rows.today', { done, of: rows.length })}</span>}
      </div>
      <ExerciseRows rows={rows} onPatch={patch} onRemove={removeRow} lastOf={(title) => lastSets(data.workouts, title)} status={status} onTick={(row, on) => void tick(row, on)} sortId={pageId} />
      {!compact && <ExerciseAdd rows={rows} workouts={data.workouts} onAdd={add} />}
      <div className="fit-card__actions fit-routine__actions">
        <Button variant="primary" className="fit-routine__start" onClick={() => void go()} data-testid="fit-routine-start"><Play className="nav-icon" aria-hidden="true" />{t('fit.start')}</Button>
        {!compact && <RemoveButton onClick={() => { void flush().then(() => removeRoutine(r, linked)); }} data-testid="fit-delete" />}
      </div>
      {!compact && <AddToCalendarButton routine={r} testId="fit-routine-schedule" />}
    </Card>
  );
}
