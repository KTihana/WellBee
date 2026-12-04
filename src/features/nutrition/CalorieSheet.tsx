import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Minus, Plus } from 'lucide-react';
import { Button, CloseButton, Disclosure } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { useSettings } from '../../store/settings';
import { useProfile } from '../setup/profileStore.ts';
import type { Suggestion } from './targets.ts';
import { UNDO_MS, useToast } from '../../lib/log';
import { CAL_LOW, CAL_MAX, CAL_MIN, clampCalories, stepCalories } from './calorieGoal.ts';
import { fmtKcal } from './calorieStrings.ts';
import { MacroForm } from './MacroForm.tsx';
import { readMacroPref } from './macroPreset.ts';
import './macroStrings.ts';

interface Props { open: boolean; onClose: () => void; suggestion: Suggestion }

/** "Daily calories": the one place the calorie goal is set. Pre-filled with the current goal; Save, or Back to automatic (with Undo). */
export function CalorieSheet({ open, onClose, suggestion }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="cal-sheet-title">
      <SheetBody key={String(open)} onClose={onClose} suggestion={suggestion} />
    </Sheet>
  );
}

/** Two views in one sheet: the calories, and (behind More) the macros. The calorie form stays mounted, so a typed number survives a look at the macros. */
function SheetBody({ onClose, suggestion }: Omit<Props, 'open'>) {
  const [view, setView] = useState<'cal' | 'macro'>('cal');
  const saved = useSettings((s) => s.calorieGoal);
  return (
    <>
      <div hidden={view !== 'cal'}><CalorieForm onClose={onClose} suggestion={suggestion} onMacros={() => setView('macro')} /></div>
      {view === 'macro' && <MacroForm onBack={() => setView('cal')} onClose={onClose} kcal={saved ?? suggestion.kcal} ageYears={suggestion.ageYears} />}
    </>
  );
}

function CalorieForm({ onClose, suggestion, onMacros }: Omit<Props, 'open'> & { onMacros: () => void }) {
  const { t } = useTranslation();
  const auto = suggestion.kcal;
  const saved = useSettings((s) => s.calorieGoal);
  const [val, setVal] = useState(String(saved ?? auto));
  const [why, setWhy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [more, setMore] = useState(false);
  const macroPref = useSettings((s) => s.macroPref);
  const n = Number(val);
  const num = Number.isFinite(n) && val.trim() !== '' ? n : null;
  const shown = num ?? saved ?? auto;
  const bump = (dir: 1 | -1) => { setTyping(false); setVal(String(stepCalories(num ?? shown, dir))); };
  const low = num != null && num < CAL_LOW;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const next = clampCalories(num ?? auto);
    // her own number equal to the suggestion is just the suggestion: stay automatic
    useSettings.getState().setCalorieGoal(next === auto ? null : next);
    onClose();
  };
  const backToAuto = () => {
    const prev = saved;
    useSettings.getState().setCalorieGoal(null);
    useToast.getState().show(t('cal.backDone'), { expiresAt: Date.now() + UNDO_MS, undo: async () => { useSettings.getState().setCalorieGoal(prev); return true; } });
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="cal-sheet">
      <div className="sheet__head">
        <h2 id="cal-sheet-title" className="ui-card__title">{t('cal.title')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="stepper" role="group" aria-label={t('cal.amount')}>
        <button type="button" className="stepper__btn" aria-label={t('cal.less')} disabled={shown <= CAL_MIN} onClick={() => bump(-1)} data-testid="cal-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
        <input className="stepper__val" type="text" inputMode="numeric" value={typing || num == null ? val : fmtKcal(num)} aria-label={t('cal.amount')} data-autofocus onChange={(e) => { setTyping(true); setVal(e.target.value.replace(/\D/g, '')); }} onBlur={() => { setTyping(false); if (num != null) setVal(String(clampCalories(num))); }} data-testid="cal-input" />
        <button type="button" className="stepper__btn" aria-label={t('cal.more')} disabled={shown >= CAL_MAX} onClick={() => bump(1)} data-testid="cal-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      <div className="cal-note ui-muted" data-testid="cal-note" data-low={low || undefined}>
        {low ? <>{t('cal.low')} <a href="https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/understanding-calories/" target="_blank" rel="noopener noreferrer">{t('cal.lowSource')}</a></> : t('cal.range', { min: fmtKcal(CAL_MIN), max: fmtKcal(CAL_MAX) })}
      </div>
      <div className="cal-suggest">
        <span data-testid="cal-suggested">{t('cal.suggested', { kcal: fmtKcal(auto) })}</span>
        <Button size="sm" disabled={num === auto} onClick={() => { setTyping(false); setVal(String(auto)); }} data-testid="cal-use-suggested">{t('cal.useSuggested')}</Button>
      </div>
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="cal-why">{t('cal.why')}</Disclosure>
      {why && (
        <div className="cal-why ui-muted" data-testid="cal-why-text">
          <p>{suggestion.basis === 'body' ? t('cal.whyBody', { cm: suggestion.heightCm, kg: Math.round(suggestion.weightKg ?? 0), age: suggestion.ageYears, kcal: fmtKcal(auto) }) : t('cal.whyAge')}</p>
          {suggestion.adjust === 'lose' && <p>{t('cal.whyLose')}</p>}
          <p>{t('cal.stepsText')}</p><p>{t('cal.workoutText')}</p><p>{t('cal.whySource')}</p>
        </div>
      )}
      {suggestion.basis === 'age' && <BodyPrompt suggestion={suggestion} />}
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="cal-more">{more ? t('log.less') : t('log.more')}</Disclosure>
      {more && (
        <button type="button" className="cal-row" onClick={onMacros} data-testid="macro-row">
          <span className="cal-row__label">{t('macro.row')}</span>
          <span className="ui-muted cal-row__extra" data-testid="macro-current">{t(`macro.preset.${readMacroPref(macroPref).preset}`)}</span>
          <ChevronRight className="cal-row__chev" aria-hidden="true" />
        </button>
      )}
      <div className="sheet__actions">
        {saved != null && <Button type="button" onClick={backToAuto} data-testid="cal-auto">{t('cal.backAuto')}</Button>}
        <Button type="submit" variant="primary" className="sheet__save" data-testid="cal-save">{t('cal.save')}</Button>
      </div>
    </form>
  );
}

/** One small inline prompt, only while height or weight is missing: two optional fields, nothing else. */
function BodyPrompt({ suggestion }: { suggestion: Suggestion }) {
  const { t } = useTranslation();
  const [cm, setCm] = useState('');
  const [kg, setKg] = useState('');
  const needCm = !suggestion.heightCm, needKg = !suggestion.weightKg;
  const c = Number(cm.replace(',', '.')), k = Number(kg.replace(',', '.'));
  const cmOk = c >= 100 && c <= 230, kgOk = k >= 25 && k <= 300;
  const ready = (!needCm || cmOk) && (!needKg || kgOk) && ((needCm && cmOk) || (needKg && kgOk));
  const add = () => { void useProfile.getState().save({ ...(needCm && cmOk ? { heightCm: c } : {}), ...(needKg && kgOk ? { weightKg: k } : {}) }); setCm(''); setKg(''); };
  return (
    <div className="cal-body" data-testid="cal-body">
      <span className="ui-muted">{t('cal.addBody')}</span>
      <div className="cal-body__row">
        {needCm && <input className="ui-input" type="number" inputMode="decimal" min={100} max={230} placeholder="cm" aria-label={t('cal.addCm')} value={cm} onChange={(e) => setCm(e.target.value)} data-testid="cal-cm" />}
        {needKg && <input className="ui-input" type="number" inputMode="decimal" min={25} max={300} step="0.1" placeholder="kg" aria-label={t('cal.addKg')} value={kg} onChange={(e) => setKg(e.target.value)} data-testid="cal-kg" />}
        <Button size="sm" disabled={!ready} onClick={add} data-testid="cal-body-add">{t('cal.add')}</Button>
      </div>
    </div>
  );
}
