import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Footprints, Pencil, Plus } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { getStepPermissionStatus, requestAutoStepPermission, type StepPermStatus } from '../../lib/fitness/autoSteps.ts';
import { addSteps, setSteps } from './actions.ts';
import { useActivity } from './hooks.ts';
import './strings.ts';

/** Thin progress bar: full width = goal; capped at 100%. */
function Bar({ value, goal, label }: { value: number; goal: number; label: string }) {
  return <div className="ui-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(value, goal)}><span style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} /></div>;
}

/** "Steps": today's steps against 8,000, with one-tap + 1,000 and click-to-type exact steps. */
export function StepsCard({ day }: { day?: string }) {
  const { t, i18n } = useTranslation();
  const a = useActivity(day);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [stepPerm, setStepPerm] = useState<StepPermStatus>(() => getStepPermissionStatus());
  const enableAuto = async () => {
    const res = await requestAutoStepPermission();
    setStepPerm(res);
  };
  const n = (v: number) => v.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB');
  const openEdit = () => { setDraft(a.stepsToday ? String(a.stepsToday) : ''); setEditing(true); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(draft.replace(/[^\d]/g, ''));
    if (draft.trim() !== '' && Number.isFinite(parsed)) void setSteps(parsed, a.today);
    setEditing(false);
  };
  return (
    <Card className="ui-stack fit-card" data-testid="steps-card">
      <div className="fit-head">
        <h2 className="fit-title">{t('fit.steps.title')}</h2>
        <Button variant="add" size="sm" onClick={() => void addSteps(1000, a.today)} aria-label={t('fit.steps.addAria')} data-testid="steps-add"><Plus className="nav-icon" aria-hidden="true" />{t('fit.steps.add', { n: n(1000) })}</Button>
      </div>
      {editing ? (
        <form className="fit-steps-form" onSubmit={submit} data-testid="steps-form" data-no-drag>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            className="ui-input fit-steps-form__in"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={String(a.stepsGoal)}
            aria-label={t('fit.steps.title')}
            data-testid="steps-input"
            autoFocus
          />
          <Button type="submit" variant="primary" size="sm" data-testid="steps-save">{t('fit.steps.save')}</Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(false)}>{t('fit.steps.cancel')}</Button>
        </form>
      ) : (
        <div>
          <button
            type="button"
            className="fit-big fit-steps-btn"
            onClick={openEdit}
            data-testid="steps-value"
            data-steps={a.stepsToday}
            data-no-drag
          >
            <span>{t('fit.steps.today', { n: n(a.stepsToday) })}</span>
            <Pencil className="fit-steps-btn__ico" aria-hidden="true" />
          </button>
          <div className="ui-muted">{t('fit.steps.of', { goal: n(a.stepsGoal) })}</div>
        </div>
      )}
      <Bar value={a.stepsToday} goal={a.stepsGoal} label={t('fit.steps.title')} />
      {stepPerm === 'default' && (
        <Button type="button" size="sm" variant="secondary" onClick={() => void enableAuto()} data-testid="steps-auto-enable">
          <Footprints className="nav-icon" aria-hidden="true" />
          {t('fit.steps.autoEnable')}
        </Button>
      )}
      {stepPerm === 'granted' && <p className="ui-muted" data-testid="steps-auto-on">{t('fit.steps.autoOn')}</p>}
      {stepPerm === 'denied' && <p className="ui-muted" data-testid="steps-auto-denied">{t('fit.steps.autoDenied')}</p>}
    </Card>
  );
}
