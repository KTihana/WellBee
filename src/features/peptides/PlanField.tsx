import { useTranslation } from 'react-i18next';
import { Segmented, SwitchRow } from '../../components/ui';
import { newTrialPlan, planTable, TRIAL_TARGETS, type StepPlan, type TrialTarget } from '../../lib/peptides.ts';
import { parseNum } from '../../lib/readings.ts';
import './strings.ts';
import './peptides.css';

/**
 * "Follow trial step-up" for retatrutide: pre-fills the planned weekly mg from what the phase 3 trials used (2 mg for four weeks, then up in steps to the
 * target she picks). Every step is a field she can change. It is a plan she chose, never advice.
 */
export function PlanField({ plan, onChange, today }: { plan: StepPlan | undefined; onChange: (p: StepPlan | undefined) => void; today: string }) {
  const { t } = useTranslation();
  const rows = plan ? planTable(plan.steps) : [];
  const setStep = (i: number, text: string) => { if (!plan) return; const n = parseNum(text); onChange({ ...plan, steps: plan.steps.map((s, k) => (k === i ? (n !== null && n > 0 && n <= 100 ? n : s) : s)) }); };
  return (
    <div className="plan" data-testid="peptide-plan">
      <SwitchRow label={t('pept.plan.follow')} on={!!plan} onToggle={() => onChange(plan ? undefined : newTrialPlan(12, today))} testId="peptide-plan-switch" />
      {plan && (
        <>
          <div className="field">
            <span className="field__label" id="plan-target-l">{t('pept.plan.target')}</span>
            <Segmented<string> labelledBy="plan-target-l" value={String(plan.target)} onChange={(v) => onChange({ ...newTrialPlan(Number(v) as TrialTarget, plan.startedOn) })}
              options={TRIAL_TARGETS.map((m) => ({ value: String(m), label: `${m} mg`, testId: `peptide-plan-target-${m}` }))} />
          </div>
          <ul className="plan__steps">
            {rows.map((r, i) => (
              <li key={i} className="plan__step">
                <span id={`plan-step-${i}`}>{r.to ? t('pept.plan.weeks', { from: r.from, to: r.to }) : t('pept.plan.weeksFrom', { from: r.from })}</span>
                <span className="plan__mg"><input className="ui-input field__input" inputMode="decimal" aria-labelledby={`plan-step-${i}`} defaultValue={String(r.mg)} key={`${plan.target}-${i}`} onChange={(e) => setStep(i, e.target.value)} data-testid={`peptide-plan-step-${i}`} /><span className="ui-muted">mg</span></span>
              </li>
            ))}
          </ul>
          <p className="ui-muted plan__note">{t('pept.plan.note')}</p>
        </>
      )}
    </div>
  );
}
