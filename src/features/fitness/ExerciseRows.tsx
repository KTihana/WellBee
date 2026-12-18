import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Plus, X } from 'lucide-react';
import { Button, Disclosure, RemoveButton, SortableStack, Tick } from '../../components/ui';
import type { WorkoutExerciseSet } from '../../lib/db/entities.ts';
import { liftText, type LastLift } from '../../lib/live.ts';
import { DurationBox, NumBox } from './NumBox.tsx';
import { cardioPaceSpeed, loggedSummary, type Row, type RowStatus } from './exerciseRows.ts';
import './strings.ts';
import { exLabel } from './names.ts';

const summary = (r: Row) => {
  if (r.unit === 'min') {
    const sec = r.durationSec ?? Math.round((r.durationMin ?? 20) * 60);
    const m = Math.floor(sec / 60);
    const rem = sec % 60;
    const parts = [rem ? `${m}:${String(rem).padStart(2, '0')}` : `${m} min`];
    if (r.distanceKm) parts.push(`${r.distanceKm} km`);
    if (r.kcal) parts.push(`${r.kcal} kcal`);
    return parts.join(' · ');
  }
  return `${r.sets ?? 3} × ${r.reps ?? 10}${r.unit === 'sec' ? ' s' : r.weightKg ? ` · ${r.weightKg} kg` : ''}`;
};

interface Props {
  rows: Row[];
  onPatch: (id: string, p: Partial<Row>) => void;
  onRemove: (id: string) => void;
  lastOf: (title: string) => LastLift | undefined;
  /** this day's progress per exercise (saved routines): a round tick at the start of each row */
  status?: Map<string, RowStatus>;
  onTick?: (row: Row, on: boolean) => void;
  /** update today's logged sets for one exercise (inline per-set & cardio editing) */
  onUpdateSets?: (row: Row, sets: WorkoutExerciseSet[]) => void;
  /** drag to reorder (hold on touch): the page id the order is kept under; the caller applies the order */
  sortId?: string;
  /** a read-only list (the Calendar's routine sheet): rows do not open, only the ticks work */
  plain?: boolean;
}

/** THE list of a routine's exercises: compact rows ("Squat  3 × 8") that open in place to Sets / Reps / kg / Rest (or cardio stats, or today's logged sets) and the round trash. */
export function ExerciseRows({ rows, onPatch, onRemove, lastOf, status, onTick, onUpdateSets, sortId, plain }: Props) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const [moreHrId, setMoreHrId] = useState<string | null>(null);
  const unitLabel = (u: Row['unit']) => (u === 'sec' ? t('fit.builder.sec') : t('fit.builder.reps'));
  const one = (r: Row): ReactNode => {
    const last = r.unit === 'min' ? undefined : lastOf(r.title);
    const open = !plain && openId === r.id;
    const st = status?.get(r.id);
    const logged = st?.loggedSets ?? [];
    const hasLogged = logged.length > 0;
    const part = st && st.setsDone > 0 && st.setsDone < st.setsPlanned && r.unit !== 'min' ? t('fit.rows.sets', { done: st.setsDone, of: st.setsPlanned }) : null;
    const displaySum = hasLogged ? loggedSummary(r, logged) : (part ?? summary(r));

    const patchCardio = (p: Partial<Row>) => {
      onPatch(r.id, p);
      if (hasLogged && onUpdateSets) {
        const cur = logged[logged.length - 1] ?? { done: true };
        const nextRow = { ...r, ...p };
        const nextSec = nextRow.durationSec ?? Math.round((nextRow.durationMin ?? 20) * 60);
        const updated: WorkoutExerciseSet = {
          ...cur,
          seconds: nextSec,
          distanceM: nextRow.distanceKm ? Math.round(nextRow.distanceKm * 1000) : undefined,
          elevationM: nextRow.elevationM ? Math.round(nextRow.elevationM) : undefined,
          kcal: nextRow.kcal ? Math.round(nextRow.kcal) : undefined,
          avgHr: nextRow.avgHr ? Math.round(nextRow.avgHr) : undefined,
          maxHr: nextRow.maxHr ? Math.round(nextRow.maxHr) : undefined,
          mets: nextRow.mets ?? undefined,
          done: true,
        };
        onUpdateSets(nextRow, [updated]);
      }
    };

    const cardioSet = hasLogged && r.unit === 'min' ? logged[logged.length - 1] : undefined;
    const cSec = cardioSet?.seconds ?? r.durationSec ?? (r.durationMin != null ? Math.round(r.durationMin * 60) : undefined);
    const cKm = cardioSet?.distanceM != null ? Math.round((cardioSet.distanceM / 1000) * 100) / 100 : r.distanceKm;
    const cElev = cardioSet?.elevationM ?? r.elevationM;
    const cKcal = cardioSet?.kcal ?? r.kcal;
    const cAvgHr = cardioSet?.avgHr ?? r.avgHr;
    const cMaxHr = cardioSet?.maxHr ?? r.maxHr;
    const cMets = cardioSet?.mets ?? r.mets;
    const pace = r.unit === 'min' ? cardioPaceSpeed(cSec, (cKm ?? 0) * 1000) : null;

    const patchSet = (idx: number, p: Partial<WorkoutExerciseSet>) => {
      if (!onUpdateSets) return;
      onUpdateSets(r, logged.map((s, i) => (i === idx ? { ...s, ...p, done: true } : s)));
    };
    const addLoggedSet = () => {
      if (!onUpdateSets) return;
      const prev = logged[logged.length - 1];
      const next: WorkoutExerciseSet = r.unit === 'sec'
        ? { seconds: prev?.seconds ?? r.reps ?? 30, done: true }
        : { reps: prev?.reps ?? r.reps ?? 10, ...(prev?.weightKg != null ? { weightKg: prev.weightKg } : r.weightKg != null ? { weightKg: r.weightKg } : {}), done: true };
      onUpdateSets(r, [...logged, next]);
    };
    const removeLoggedSet = (idx: number) => {
      if (!onUpdateSets) return;
      onUpdateSets(r, logged.filter((_, i) => i !== idx));
    };

    return (
      <div className="fit-ex" data-testid="fit-ex" data-open={open ? 'yes' : 'no'} data-done={st?.done ? 'yes' : undefined}>
        <div className="fit-ex__head" data-plain={plain || undefined} onClick={plain ? undefined : () => setOpenId(open ? null : r.id)} data-testid="fit-ex-open">
          {onTick && <Tick label={t('fit.rows.done', { name: exLabel(r.title) })} checked={!!st?.done} onChange={(e) => onTick(r, e.target.checked)} onClick={(e) => e.stopPropagation()} data-testid="fit-ex-tick" />}
          <span className="fit-ex__name">{exLabel(r.title)}</span>
          {open && !hasLogged && last ? <span className="ui-muted fit-ex__sum" data-testid="fit-last">{t('fit.builder.last', { text: liftText(last[0], 'kg') })}</span> : <span className="ui-muted fit-ex__sum">{displaySum}</span>}
          {!plain && <button type="button" className="fit-ex__chev" aria-expanded={open} aria-label={t('fit.builder.open', { name: exLabel(r.title) })}><ChevronDown className="sheet__chev" aria-hidden="true" /></button>}
        </div>
        {open && (
          <div className="fit-ex__body-wrap">
            {r.unit === 'min' ? (
              <div className="fit-cardio" data-testid="fit-cardio-editor">
                <div className="fit-boxes fit-boxes--2">
                  <DurationBox label={t('fit.cardio.timeMin')} seconds={cSec} onChange={(sec) => patchCardio({ durationSec: sec, durationMin: sec != null ? Math.round((sec / 60) * 10) / 10 : undefined })} testId="fit-min" />
                  <NumBox label={t('fit.cardio.distanceKm')} value={cKm} decimal onChange={(v) => patchCardio({ distanceKm: v })} testId="fit-dist" />
                  <NumBox label={t('fit.cardio.climbedM')} value={cElev} onChange={(v) => patchCardio({ elevationM: v })} testId="fit-elev" />
                  <NumBox label={t('fit.cardio.kcal')} value={cKcal} onChange={(v) => patchCardio({ kcal: v })} testId="fit-kcal" />
                </div>
                {pace && <p className="ui-muted fit-cardio__pace" data-testid="fit-cardio-pace">{t('fit.cardio.paceSpeed', { pace: pace.pace, speed: pace.speedKmh })}</p>}
                <div className="fit-cardio__foot">
                  <Disclosure open={moreHrId === r.id} onToggle={() => setMoreHrId(moreHrId === r.id ? null : r.id)} testId="fit-cardio-more">{t('fit.cardio.more')}</Disclosure>
                  <RemoveButton className="fit-ex__x" label={t('fit.builder.removeEx', { name: exLabel(r.title) })} onClick={() => onRemove(r.id)} data-testid="fit-ex-remove" />
                </div>
                {moreHrId === r.id && (
                  <div className="fit-boxes fit-boxes--3">
                    <NumBox label={t('fit.cardio.avgHr')} value={cAvgHr} onChange={(v) => patchCardio({ avgHr: v })} testId="fit-avghr" />
                    <NumBox label={t('fit.cardio.maxHr')} value={cMaxHr} onChange={(v) => patchCardio({ maxHr: v })} testId="fit-maxhr" />
                    <NumBox label={t('fit.cardio.mets')} value={cMets} decimal onChange={(v) => patchCardio({ mets: v })} testId="fit-mets" />
                  </div>
                )}
              </div>
            ) : hasLogged && onUpdateSets ? (
              <div className="fit-logged" data-testid="fit-logged-sets">
                <div className="fit-logged__head">
                  <span className="fit-label">{t('fit.rows.todaySets')}</span>
                  <RemoveButton className="fit-ex__x" label={t('fit.builder.removeEx', { name: exLabel(r.title) })} onClick={() => onRemove(r.id)} data-testid="fit-ex-remove" />
                </div>
                <div className="fit-logged__list">
                  {logged.map((s, idx) => (
                    <div className="fit-logged__row" key={idx} data-testid="fit-logged-set">
                      <span className="fit-logged__n">{t('fit.rows.setN', { n: idx + 1 })}</span>
                      {r.unit === 'sec' ? (
                        <NumBox label={t('fit.builder.sec')} value={s.seconds} onChange={(v) => patchSet(idx, { seconds: v ?? 0 })} testId={`fit-set-sec-${idx}`} />
                      ) : (
                        <>
                          <NumBox label={t('fit.builder.reps')} value={s.reps} onChange={(v) => patchSet(idx, { reps: v ?? 0 })} testId={`fit-set-reps-${idx}`} />
                          <NumBox label={t('fit.builder.kg')} value={s.weightKg} decimal onChange={(v) => patchSet(idx, { weightKg: v })} testId={`fit-set-kg-${idx}`} />
                        </>
                      )}
                      <button type="button" className="icon-btn fit-logged__del" aria-label={t('fit.rows.removeSet', { n: idx + 1 })} onClick={() => removeLoggedSet(idx)} data-testid={`fit-set-del-${idx}`}>
                        <X className="nav-icon" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
                <Button size="sm" onClick={addLoggedSet} data-testid="fit-logged-add">
                  <Plus className="nav-icon" aria-hidden="true" />{t('fit.rows.addSet')}
                </Button>
              </div>
            ) : (
              <div className="fit-ex__body">
                <div className={r.unit === 'sec' ? 'fit-boxes fit-boxes--3' : 'fit-boxes'}>
                  <NumBox label={t('fit.builder.sets')} value={r.sets} onChange={(v) => onPatch(r.id, { sets: v })} testId="fit-sets" />
                  <NumBox label={unitLabel(r.unit)} value={r.reps} onChange={(v) => onPatch(r.id, { reps: v })} testId="fit-reps" />
                  {r.unit !== 'sec' && <NumBox label={t('fit.builder.kg')} value={r.weightKg} decimal onChange={(v) => onPatch(r.id, { weightKg: v })} testId="fit-kg" />}
                  <NumBox label={t('fit.builder.rest')} value={r.restSec} onChange={(v) => onPatch(r.id, { restSec: v })} testId="fit-rest" />
                </div>
                <RemoveButton className="fit-ex__x" label={t('fit.builder.removeEx', { name: exLabel(r.title) })} onClick={() => onRemove(r.id)} data-testid="fit-ex-remove" />
              </div>
            )}
          </div>
        )}
      </div>
    );
  };
  if (sortId) return <SortableStack pageId={sortId} className="fit-exlist__rows" items={rows.map((r) => ({ id: r.id, node: one(r), title: r.title }))} />;
  return <div className="fit-exlist__rows">{rows.map((r) => <div key={r.id}>{one(r)}</div>)}</div>;
}
