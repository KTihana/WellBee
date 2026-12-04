import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, RemoveButton } from '../../components/ui';
import type { CalendarItem, Routine, RoutineKind, RoutineRepeat, RoutineStep, SkinProduct } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { isoWeekday, parseDate } from '../../lib/recurrence.ts';
import { isDaily } from '../../lib/routines.ts';
import { DEFAULT_REPS, DEFAULT_SETS, DEFAULT_REST_SEC, holdSeconds, isTimedStep, normalizeSteps } from '../../lib/live.ts';
import { dayKey } from '../water/water.ts';
import { createRoutine, removeRoutine, updateRoutine } from './routines.ts';
import { DurationField, KindField, ReminderField, RepeatField, SwitchRow, TimeField, durationOf, remindOf, useSchedule, type Repeat } from './ScheduleFields.tsx';
import { Sheet } from './Sheet.tsx';
import { useLog } from '../../lib/log';
import './strings.ts';
import { exLabel, routineLabel } from '../fitness/names.ts';

export const ROUTINE_KINDS: RoutineKind[] = ['workout', 'skincare', 'supplement', 'custom'];

interface Props { open: boolean; onClose: () => void; routine?: Routine; linked?: CalendarItem }

/** Create / edit a routine. Name up front; kind, time, repeat, duration and steps behind "More". */
export function RoutineSheet({ open, onClose, routine, linked }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="routine-sheet-title">
      <Form key={routine?.id ?? 'new'} onClose={onClose} routine={routine} linked={linked} />
    </Sheet>
  );
}

function toSchedule(r?: RoutineRepeat): { repeat: Repeat; days: number[]; interval: number } {
  if (!r) return { repeat: 'daily', days: [], interval: 2 }; // a new routine repeats every day unless told otherwise
  if (isDaily(r)) return { repeat: 'daily', days: [], interval: 2 };
  if (r?.kind === 'weekdays') return { repeat: 'weekly', days: r.days, interval: 2 };
  if (r?.kind === 'everyNDays') return { repeat: 'every', days: [], interval: r.interval };
  return { repeat: 'none', days: [], interval: 2 };
}

function Form({ onClose, routine, linked }: Omit<Props, 'open'>) {
  const { t } = useTranslation();
  const uid = useId();
  const [name, setName] = useState(routine ? routineLabel(routine.id, routine.name) : '');
  const [kind, setKind] = useState<RoutineKind>(routine?.kind ?? 'custom');
  const [steps, setSteps] = useState<RoutineStep[]>(() => normalizeSteps(routine?.steps, newId).map((x) => ({ ...x, title: exLabel(x.title) })));
  const [openStep, setOpenStep] = useState<string | null>(null);
  const patchStep = (id: string, p: Partial<RoutineStep>) => setSteps((cur) => cur.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const [onCal, setOnCal] = useState(true);
  const [more, setMore] = useState(false);
  const [s, set] = useSchedule({ time: routine?.defaultTime, durationMin: routine?.defaultDurationMin, remindMin: routine?.defaultRemindMin, ...toSchedule(routine?.defaultRepeat) });
  const today = dayKey();
  const shelf = useLog('skinShelf');
  const inv = useLog('inventory');
  const skinProducts = useMemo(() => {
    const list = shelf.items.filter((p) => !p.ranOutAt);
    const names = new Set(list.map((p) => p.name.toLowerCase()));
    for (const it of inv.items) {
      if (it.kind === 'skincare' && !names.has(it.name.toLowerCase())) {
        list.push({ id: it.id, name: it.name, type: 'other' } as SkinProduct);
      }
    }
    return list;
  }, [shelf.items, inv.items]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = name.trim();
    if (!title) return;
    const days = (s.days.length ? s.days : [isoWeekday(parseDate(today))]).slice().sort((a, b) => a - b);
    const defaultRepeat: RoutineRepeat = s.repeat === 'weekly' ? { kind: 'weekdays', days } : s.repeat === 'daily' ? { kind: 'everyNDays', interval: 1 } : s.repeat === 'every' ? { kind: 'everyNDays', interval: s.interval } : { kind: 'none' };
    const data = { kind, name: title, steps: steps.map((x) => ({ ...x, title: x.title.trim() })).filter((x) => x.title), defaultTime: s.time || undefined, defaultDurationMin: durationOf(s), defaultRemindMin: remindOf(s), defaultRepeat };
    const ok = routine ? await updateRoutine(routine, data, linked) : !!(await createRoutine({ ...data, source: 'user' }, { putOnCalendar: onCal, start: today }));
    if (ok) onClose();
  };

  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="routine-sheet-title" className="ui-card__title">{routine ? t('routines.editTitle') : t('routines.newTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-n`} className="field__label">{t('routines.name')}</label>
        <input id={`${uid}-n`} className="ui-input field__input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('routines.namePh')} autoFocus data-testid="routine-name" />
        {!routine && onCal && !more && <span className="ui-muted">{t('routines.goesOn')}</span>}
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="routine-more">{more ? t('calendar.sheet.less') : t('calendar.sheet.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <p className="ui-muted sheet__hint">{t('calendar.sheet.allOptional')}</p>
          <KindField kinds={ROUTINE_KINDS} value={kind} labels={Object.fromEntries(ROUTINE_KINDS.map((k) => [k, k === 'custom' ? t('routines.kindOther') : t(`calendar.kind.${k}`)]))} onPick={(k) => setKind(k as RoutineKind)} testPrefix="rkind" />
          <div className="field">
            <span className="field__label">{t('routines.steps')}</span>
            <div className="steps">
              <ol className="steps__list">
                {steps.map((st, i) => (
                  <li key={st.id} className="steps__item">
                    <div className="steps__row">
                      <span className="steps__n" aria-hidden="true">{i + 1}</span>
                      <input className="steps__input" aria-label={t('routines.stepPh', { n: i + 1 })} placeholder={t('routines.stepPh', { n: i + 1 })} value={st.title} onChange={(e) => patchStep(st.id, { title: e.target.value })} />
                      <button type="button" className="steps__x" aria-label={t('routines.removeStep')} onClick={() => setSteps(steps.filter((x) => x.id !== st.id))}><Trash2 className="steps__xicon" aria-hidden="true" /></button>
                    </div>
                    {st.title.trim() && (
                      <button type="button" className="steps__meta" aria-expanded={openStep === st.id} onClick={() => setOpenStep(openStep === st.id ? null : st.id)} data-testid="step-details">
                        {stepMeta(st, kind, t)}<ChevronDown className="sheet__chev" aria-hidden="true" />
                      </button>
                    )}
                    {openStep === st.id && <StepDetails st={st} kind={kind} onPatch={(p) => patchStep(st.id, p)} />}
                  </li>
                ))}
              </ol>
              <button type="button" className="steps__add" onClick={() => { const id = newId(); setSteps([...steps, { id, title: '' }]); }} data-testid="add-step"><Plus className="steps__xicon" aria-hidden="true" />{t('routines.addStep')}</button>
              {(kind === 'skincare' || name.toLowerCase().includes('skin') || name.toLowerCase().includes('kož') || name.toLowerCase().includes('njeg')) && skinProducts.length > 0 && (
                <div className="routine-inventory-chips" data-testid="routine-inventory-chips" style={{ marginBlockStart: 'var(--space-2)' }}>
                  <span className="ui-muted" style={{ fontSize: 'var(--text-chip)', display: 'block', marginBlockEnd: 'var(--space-1)' }}>
                    {t('routines.fromInventory')}
                  </span>
                  <div className="ui-chips" role="group" aria-label={t('routines.fromInventory')}>
                    {skinProducts.filter((p) => !steps.some((st) => st.title.trim().toLowerCase() === p.name.trim().toLowerCase())).map((p) => (
                      <Chip key={p.id} onClick={() => { const id = newId(); setSteps([...steps, { id, title: p.name }]); }} data-testid="routine-inv-chip">
                        <Plus className="quick__plus" aria-hidden="true" />
                        {p.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          <TimeField s={s} set={set} />
          <ReminderField s={s} set={set} />
          <RepeatField s={s} set={set} fallbackDay={isoWeekday(parseDate(today))} />
          <DurationField s={s} set={set} />
          {!routine && (
            <div className="field">
              <SwitchRow label={t('routines.onToggle')} on={onCal} onToggle={() => setOnCal(!onCal)} testId="routine-oncal" />
            </div>
          )}
        </div>
      )}
      <div className="sheet__actions">
        {routine && (
          <RemoveButton onClick={() => { onClose(); void removeRoutine(routine, linked); }} data-testid="routine-delete" />
        )}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!name.trim()} data-testid="routine-save">{t('calendar.sheet.save')}</Button>
      </div>
    </form>
  );
}

/** Short summary under a step: "3 x 10 . rest 1:30" for workouts, "Timer 30 s" otherwise (defaults shown when nothing is set). */
function stepMeta(st: RoutineStep, kind: RoutineKind, t: TFunction): string {
  if (kind === 'workout') {
    if (isTimedStep(st)) return `${st.sets ?? DEFAULT_SETS} \u00d7 ${holdSeconds(st)} ${t('live.sec')} \u00b7 ${t('live.rest').toLowerCase()} ${st.restSec ?? DEFAULT_REST_SEC} s`;
    const kg = st.weightKg ? ` \u00d7 ${st.weightKg} kg` : '';
    return `${st.sets ?? DEFAULT_SETS} \u00d7 ${st.reps ?? DEFAULT_REPS}${kg} \u00b7 ${t('live.rest').toLowerCase()} ${st.restSec ?? DEFAULT_REST_SEC} s`;
  }
  return st.durationSec ? t('routines.timerOn', { sec: st.durationSec }) : t('routines.timerOff');
}

const num = (v: string): number | undefined => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : undefined; };

/** Optional details behind a step: sets / reps / weight / rest for workouts, a timer for the rest. Everything has a smart default. */
function StepDetails({ st, kind, onPatch }: { st: RoutineStep; kind: RoutineKind; onPatch: (p: Partial<RoutineStep>) => void }) {
  const { t } = useTranslation();
  const f = (label: string, value: number | undefined, ph: number, key: keyof RoutineStep, int = true) => (
    <label className="steps__fld"><span className="field__label">{label}</span>
      <input className="ui-input field__input" type="text" inputMode={int ? 'numeric' : 'decimal'} value={value ?? ''} placeholder={String(ph)} onChange={(e) => { const n = num(e.target.value); onPatch({ [key]: n == null ? undefined : int ? Math.round(n) : n }); }} data-testid={`step-${String(key)}`} />
    </label>
  );
  return (
    <div className="steps__detail">
      {kind === 'workout' ? (
        <>
          {f(t('routines.setsLbl'), st.sets, DEFAULT_SETS, 'sets')}
          {isTimedStep(st) ? f(t('routines.secLbl'), st.durationSec, holdSeconds({ ...st, durationSec: undefined }), 'durationSec') : (
            <>
              {f(t('routines.repsLbl'), st.reps, DEFAULT_REPS, 'reps')}
              {f(t('routines.kgLbl'), st.weightKg, 0, 'weightKg', false)}
            </>
          )}
          {f(t('routines.restLbl'), st.restSec, DEFAULT_REST_SEC, 'restSec')}
        </>
      ) : f(t('routines.timerLbl'), st.durationSec, 30, 'durationSec')}
    </div>
  );
}
