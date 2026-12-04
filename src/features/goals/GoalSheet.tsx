import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Button, CloseButton, Tick, RemoveButton } from '../../components/ui';
import type { GoalKind, GoalMilestone, UserGoal } from '../../lib/db/goal-entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { DEFAULT_START, DEFAULT_TARGET, GOAL_KINDS, currentValue, isMeasurable, reachedBy, suggestMilestones } from '../../lib/goals.ts';
import { Choice } from '../calendar/ScheduleFields.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { addGoal, removeGoal, saveGoal } from './actions.ts';
import { milestoneText } from './format.ts';
import type { GoalData } from '../../lib/goals.ts';
import './strings.ts';

/** `goal` = an existing goal to edit, `'new'` = a new one, null = closed. */
export function GoalSheet({ goal, data, onClose }: { goal: UserGoal | 'new' | null; data: GoalData; onClose: () => void }) {
  return (
    <Sheet open={!!goal} onClose={onClose} labelledBy="goal-sheet-title">
      {goal && <Form key={goal === 'new' ? 'new' : goal.id} goal={goal === 'new' ? null : goal} data={data} onClose={onClose} />}
    </Sheet>
  );
}

const num = (s: string): number | undefined => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) && n >= 0 ? n : undefined; };
const show = (n: number | undefined) => (n == null ? '' : String(n));
/** A milestone row as typed: the number or words stay text until Save. */
interface Row { id: string; text: string; doneOn?: string }

function Form({ goal, data, onClose }: { goal: UserGoal | null; data: GoalData; onClose: () => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const [kind, setKind] = useState<GoalKind>(goal?.kind ?? 'weight');
  const cur = useMemo(() => currentValue(kind, data), [kind, data]);
  const startOf = (k: GoalKind): number | undefined => goal && goal.kind === k ? goal.start : currentValue(k, data) ?? DEFAULT_START[k];
  const defaultTarget = (k: GoalKind): number | undefined => {
    if (k === 'weight') { const c = currentValue('weight', data); return c != null ? Math.round((c - 2) * 2) / 2 : undefined; }
    return DEFAULT_TARGET[k];
  };
  const [title, setTitle] = useState(goal?.title ?? '');
  const [target, setTarget] = useState(show(goal ? goal.target : defaultTarget('weight')));
  const [now, setNow] = useState(show(goal?.start ?? currentValue('weight', data)));
  const suggestRows = (k: GoalKind, tg: number | undefined, st: number | undefined): Row[] => suggestMilestones(k, st, tg).map((v) => ({ id: newId(), text: String(v) }));
  const [rows, setRows] = useState<Row[]>(() => goal
    ? goal.milestones.map((m) => ({ id: m.id, text: m.value != null ? String(m.value) : m.label ?? '', doneOn: m.doneOn }))
    : suggestRows('weight', num(show(defaultTarget('weight'))), currentValue('weight', data)));
  const [edited, setEdited] = useState(!!goal);

  const measurable = isMeasurable(kind);
  const startNum = kind === 'weight' ? num(now) : startOf(kind);
  const targetNum = num(target);
  const resuggest = (k: GoalKind, tg: number | undefined, st: number | undefined) => { if (!edited) setRows(suggestRows(k, tg, st)); };
  const pickKind = (k: GoalKind) => {
    if (goal || k === kind) return;
    setKind(k);
    const tg = defaultTarget(k);
    setTarget(show(tg));
    setNow(show(currentValue(k, data)));
    setRows(suggestRows(k, tg, startOf(k)));
    setEdited(false);
  };
  const unitHint = kind === 'weight' ? 'kg' : kind === 'sleep' ? 'min' : '';

  const asMilestone = (r: Row): GoalMilestone | null => {
    if (!measurable) return r.text.trim() ? { id: r.id, label: r.text.trim(), doneOn: r.doneOn } : null;
    const v = num(r.text);
    return v == null ? null : { id: r.id, value: v, doneOn: r.doneOn };
  };
  const draft = (): GoalMilestone[] => {
    const list = rows.map(asMilestone).filter((m): m is GoalMilestone => !!m);
    return measurable ? list.sort((a, b) => ((startNum ?? 0) <= (targetNum ?? 0) ? (a.value! - b.value!) : (b.value! - a.value!))) : list;
  };
  const valid = measurable ? targetNum != null && (kind !== 'weight' || startNum != null) : !!title.trim();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const milestones = draft();
    const body = { kind, title: measurable ? undefined : title.trim(), start: measurable ? startNum : undefined, target: measurable ? targetNum : undefined, milestones };
    const ok = goal ? await saveGoal(goal.id, body) : !!(await addGoal(body));
    if (ok) onClose();
  };
  const preview: UserGoal = { id: goal?.id ?? '', createdAt: '', updatedAt: '', kind, start: startNum, target: targetNum, milestones: draft() };
  const setRow = (id: string, text: string) => { setRows(rows.map((r) => (r.id === id ? { ...r, text } : r))); setEdited(true); };
  const toggleRow = (id: string) => { setRows(rows.map((r) => (r.id === id ? { ...r, doneOn: r.doneOn ? undefined : dayKey() } : r))); setEdited(true); };
  const delRow = (id: string) => { setRows(rows.filter((r) => r.id !== id)); setEdited(true); };
  const addRow = () => {
    const last = num(rows[rows.length - 1]?.text ?? '');
    const text = measurable && last != null && targetNum != null ? String(targetNum) : '';
    setRows([...rows, { id: newId(), text }]); setEdited(true);
  };

  return (
    <form className="sheet__body" onSubmit={submit} data-testid="goal-form">
      <div className="sheet__head">
        <h2 id="goal-sheet-title" className="ui-card__title">{goal ? t('goals.editTitle') : t('goals.newTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {!goal && (
        <div className="field">
          <span className="field__label">{t('goals.type')}</span>
          <Choice label={t('goals.type')} split options={GOAL_KINDS.map((k) => ({ key: k, label: t(`goals.kind.${k}`), on: kind === k, onPick: () => pickKind(k), testId: `goal-kind-${k}` }))} />
        </div>
      )}
      {!measurable && (
        <div className="field">
          <label htmlFor={`${uid}-n`} className="field__label">{t('goals.name')}</label>
          <input id={`${uid}-n`} className="ui-input field__input" value={title} placeholder={t('goals.namePh')} onChange={(e) => setTitle(e.target.value)} data-testid="goal-title" />
        </div>
      )}
      {measurable && (
        <div className="goal-fields">
          {kind === 'weight' && cur == null && (
            <div className="field">
              <label htmlFor={`${uid}-s`} className="field__label">{t('goals.now')}{unitHint && ` (${unitHint})`}</label>
              <input id={`${uid}-s`} className="ui-input field__input" inputMode="decimal" value={now} onChange={(e) => { setNow(e.target.value); resuggest(kind, targetNum, num(e.target.value)); }} data-testid="goal-now" />
            </div>
          )}
          <div className="field">
            <label htmlFor={`${uid}-t`} className="field__label">{t('goals.target')}{unitHint && ` (${unitHint})`}</label>
            <input id={`${uid}-t`} className="ui-input field__input" inputMode="decimal" value={target} onChange={(e) => { setTarget(e.target.value); resuggest(kind, num(e.target.value), startNum); }} data-testid="goal-target" />
          </div>
        </div>
      )}
      <div className="field">
        <span className="field__label">{t('goals.milestones')}</span>
        <div className="goal-ms" data-testid="goal-milestones">
          {rows.map((r, i) => {
            const m = asMilestone(r);
            const auto = !!m && reachedBy(preview, m, cur) && !r.doneOn;
            const done = !!r.doneOn || auto;
            const name = m ? milestoneText(t, kind, m) : t('goals.milestone');
            return (
              <div className="goal-ms__row" key={r.id} data-testid="goal-ms-row">
                <Tick label={t('goals.tickBy', { what: name })} checked={done} disabled={auto} onChange={() => toggleRow(r.id)} data-testid="goal-ms-tick" />
                <input className="ui-input goal-ms__input" inputMode={measurable ? 'decimal' : 'text'} value={r.text} aria-label={`${t('goals.milestone')} ${i + 1}`} placeholder={measurable ? undefined : t('goals.milestoneLabelPh')} onChange={(e) => setRow(r.id, e.target.value)} data-testid="goal-ms-input" />
                <button type="button" className="icon-btn" aria-label={t('goals.removeMilestone')} onClick={() => delRow(r.id)} data-testid="goal-ms-remove"><Trash2 className="nav-icon" aria-hidden="true" /></button>
              </div>
            );
          })}
        </div>
        <Button type="button" size="sm" className="goal-ms__add" onClick={addRow} data-testid="goal-ms-add"><Plus className="nav-icon" aria-hidden="true" />{t('goals.addMilestone')}</Button>
      </div>
      <div className="sheet__actions">
        {goal && <RemoveButton onClick={() => { onClose(); void removeGoal(goal.id); }} data-testid="goal-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!valid} data-testid="goal-save">{t('goals.save')}</Button>
      </div>
    </form>
  );
}
