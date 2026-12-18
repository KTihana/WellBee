import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight } from 'lucide-react';
import { Button, Card, ProgressRing, Disclosure, StackedMacroBar, MacroLegend } from '../../components/ui';
import type { NutrientKey } from '../../lib/foods/types.ts';
import { useAskOnce } from '../setup/profileStore.ts';
import type { dayTotals } from './diary.ts';
import { nutritionExtras } from '../../lib/dna/recommend.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { useSettings } from '../../store/settings';
import { RecReason } from '../dna/DnaReason.tsx';
import './dnaRecStrings.ts';
import { macroTargets, type GramRange, type Target } from './targets.ts';
import { useCalorieBudget } from './useCalorieBudget.ts';
import { useNutrientTargets } from './useNutrientTargets.ts';
import { CalorieSheet } from './CalorieSheet.tsx';
import { fmtKcal } from './calorieStrings.ts';
import { macroBar } from './macroBar.ts';
import { knownMacroCount, macroShares, splitOf, type DayMacros } from './macroSplit.ts';
import { VEG_FOCUS } from './vegFocus.ts';
import { RateRow } from './RateRow.tsx';
import { useProfile } from '../setup/profileStore.ts';
import { proteinGoalApplies } from './targets.ts';
import './foodFitStrings.ts';
import { NutrientList, fmtG } from './NutrientList.tsx';
import { useStack } from '../supplements/hooks.ts';
import { fatSolubleSupplements } from '../../lib/ripples/rules.ts';
import '../../lib/ripples/strings.ts';
import { mergeSupplementNutrients } from './supplementNutrients.ts';
import './strings.ts';
import './summaryStrings.ts';

interface Props { totals: ReturnType<typeof dayTotals>; weightKg?: number; ageYears?: number; /** the day shown (workouts of that day add to its target); default today */ date?: string; /** false: the goal row is shown but not tappable (Today); the goal is set in Nutrition only */ editable?: boolean }

/** Energy ring + Protein/Carbs/Fat bars (carbs and fat fill up to the low end of a healthy range), weight prompt, Why?, Nutrients. */
export default function SummaryCard({ totals, weightKg: profileKg, ageYears, date, editable = true }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const view = useSettings((s) => s.calorieView);
  const left = view === 'left';
  const { budget, weightKg, dnaProfile, targets, dna, extras, recs, veg } = useNutrientTargets(date, ageYears, profileKg);
  const suppStack = useStack(date);
  const takenSupps = useMemo(() => suppStack.groups.flatMap((g) => g.rows).filter((r) => r.taken).map((r) => r.s), [suppStack.groups]);
  const fattyMeal = (totals.totals.fat ?? 0) >= 8;
  const hasFatSupps = useMemo(() => fatSolubleSupplements(takenSupps).length > 0, [takenSupps]);
  const combinedTotals = useMemo(() => mergeSupplementNutrients(totals, takenSupps, { fattyMeal }), [totals, takenSupps, fattyMeal]);
  const macroPref = useSettings((s) => s.macroPref);
  const goals = useProfile((s) => s.profile?.goals);
  const pregnant = useSettings((s) => s.pregnancy) !== 'off';
  const macros = useMemo(() => macroTargets({ ageYears, weightKg, kcal: budget.total, macroPref, goals, pregnant }), [ageYears, weightKg, budget.total, macroPref, goals, pregnant]);
  // An empty day is a true 0 (nothing eaten); with entries, a null total stays "unknown".
  const val = (k: NutrientKey) => (totals.entries ? totals.totals[k] : 0);
  // a macro no food had data for is unknown ("–"), never 0 g; with fewer than two known there is no split to draw
  const dm: DayMacros = { kcal: val('kcal') ?? 0, protein: val('protein') ?? 0, carbs: val('carbs') ?? 0, fat: val('fat') ?? 0, entries: totals.entries, known: { protein: val('protein') != null && !!totals.entries, carbs: val('carbs') != null && !!totals.entries, fat: val('fat') != null && !!totals.entries } };
  const split = splitOf(dm);
  const goal = budget.total;
  const shares = macroShares(split);
  const known = split.p + split.c + split.f > 0;
  const partialSplit = totals.entries > 0 && knownMacroCount(dm) < 2;
  const part = (k: NutrientKey) => totals.entries > 0 && val(k) != null && totals.unknownCount[k] > 0;
  return (
    <Card className="summary" data-testid="summary">
      <div className="summary__top">
        <Energy kcal={val('kcal') ?? 0} target={targets.kcal} view={view} />
        <div className="summary__bars">
          <Bar label={t('food.protein')} value={val('protein')} range={macros.protein} goalAt={macros.protein.target} partial={part('protein')} neverAbove left={left} testId="bar-protein" />
          <Bar label={t('food.carbs')} value={val('carbs')} range={macros.carbsG} partial={part('carbs')} left={left} testId="bar-carbs" />
          <Bar label={t('food.fat')} value={val('fat')} range={macros.fatG} partial={part('fat')} left={left} testId="bar-fat" />
        </div>
      </div>
      <div className="summary__split" data-testid="split">
        <StackedMacroBar p={split.p} c={split.c} f={split.f} rest={split.rest} goal={goal} scale={Math.max(goal * 1.25, split.total)} label={t('food.splitLabel', { kcal: fmtKcal(Math.round(split.total)), goal: fmtKcal(Math.round(goal)) })} testId="split-bar" />
        <MacroLegend shares={shares} quiet={!known} hidden={partialSplit} />
      </div>
      {editable && <GoalRow budget={budget} onOpen={() => setCalOpen(true)} />}
      {editable && <RateRow budget={budget} />}
      <div className="summary__links">
        <Disclosure open={why} onToggle={() => setWhy(!why)} testId="why-toggle">{t('food.why')}</Disclosure>
        <Disclosure open={open} onToggle={() => setOpen(!open)} testId="nutrients-toggle">{open ? t('food.hideNutrients') : t('food.nutrients')}</Disclosure>
      </div>
      {why && <div className="summary__why" data-testid="why"><p className="ui-muted">{t('food.whyText')}</p><p className="ui-muted" data-testid="why-protein">{t(macros.protein.basis === 'weight' ? (proteinGoalApplies(goals, pregnant) && macros.protein.target ? 'food.whyProteinGoal' : 'food.whyProteinWeight') : 'food.whyProteinEnergy')}</p><p className="ui-muted">{t('food.rangeNote')}</p>{budget.bonus > 0 && <p className="ui-muted" data-testid="why-workout">{t('cal.workoutText')}</p>}{macros.protein.basis === 'energy' && <WeightPrompt />}{veg && <VegWhy targets={targets} />}<DnaExtras extras={extras} recs={recs} /></div>}
      {editable && <CalorieSheet open={calOpen} onClose={() => setCalOpen(false)} suggestion={budget.suggestion} />}
      {open && hasFatSupps && <p className="ui-muted" style={{ marginBottom: 'var(--space-2)' }} data-testid="fat-absorption-note">{t(fattyMeal ? 'ripples.fatBoostBadge' : 'ripples.fatNeedBadge')}</p>}
      {open && <NutrientList totals={combinedTotals} targets={targets} dna={dna} profile={dnaProfile} veg={veg} />}
    </Card>
  );
}

/** Always rendered: "Your daily calories" (with clean subline "1,200 + 40 from workout" when a workout adds a bonus) and total kcal + chevron on the right. Opens the Daily calories sheet. */
function GoalRow({ budget, onOpen }: { budget: ReturnType<typeof useCalorieBudget>; onOpen: () => void }) {
  const { t } = useTranslation();
  const extra = budget.bonus > 0 ? t('cal.bonus', { base: fmtKcal(budget.base), bonus: fmtKcal(budget.bonus) }) : '';
  return (
    <button type="button" className="cal-row" onClick={onOpen} data-testid="cal-row" data-custom={budget.custom || undefined}>
      <span className="cal-row__text">
        <span className="cal-row__label">{t(budget.custom ? 'cal.rowCustom' : 'cal.row')}</span>
        {extra && <span className="ui-muted cal-row__extra" data-testid="cal-bonus">{extra}</span>}
      </span>
      <span className="cal-row__right">
        <span className="cal-row__total">{fmtKcal(Math.round(budget.total))} {t('food.kcal')}</span>
        <ChevronRight className="cal-row__chev" aria-hidden="true" />
      </span>
    </button>
  );
}

/** The calorie ring is a button: a tap cycles eaten -> left ("340 left"; "over by 120" once past the goal) and back. The choice is a synced pref. The width is fixed, so nothing resizes. */
function Energy({ kcal, target, view }: { kcal: number; target?: Target; view: 'eaten' | 'left' }) {
  const { t } = useTranslation();
  const goal = Math.round(target?.amount ?? 0);
  const eaten = Math.round(kcal);
  const remaining = goal - eaten;
  const over = view === 'left' && target != null && remaining < 0;
  const mode = !target || view === 'eaten' ? 'eaten' : over ? 'over' : 'left';
  const shown = mode === 'eaten' ? eaten : Math.abs(remaining);
  const caption = mode === 'eaten' ? (target ? t('food.ofTarget', { target: fmtKcal(goal), unit: t('food.kcal') }) : t('food.kcal')) : t(mode === 'over' ? 'cal.ringOver' : 'cal.ringLeft');
  const name = mode === 'eaten' ? t('cal.ringEatenName', { eaten: fmtKcal(eaten), goal: fmtKcal(goal) }) : t(mode === 'over' ? 'cal.ringOverName' : 'cal.ringLeftName', { n: fmtKcal(Math.abs(remaining)) });
  return (
    <div className="summary__energy">
      <button type="button" className="summary__ring" disabled={!target} onClick={() => useSettings.getState().setCalorieView(view === 'eaten' ? 'left' : 'eaten')} aria-label={name} data-testid="ring-toggle" data-mode={mode}>
        <ProgressRing value={eaten} max={goal} size={104} stroke={10} outlined>{fmtKcal(shown)}</ProgressRing>
      </button>
      <div className="ui-muted summary__caption" data-testid="ring-caption" aria-hidden="true">{caption}</div>
    </div>
  );
}

/** A bar that fills up to the low end of the target (of the healthy range; protein never goes "above": no upper limit). In range: accent fill and a tick; above it: stays full, number quietly marked. */
function Bar({ label, value, range, goalAt, partial, neverAbove, left, testId }: { label: string; value: number | null; range: GramRange; /** the number the bar fills to (a raised protein range aims at its middle); default the low end */ goalAt?: number; /** some foods had no data: the number is "at least" */ partial?: boolean; neverAbove?: boolean; left?: boolean; testId: string }) {
  const { t } = useTranslation();
  const lo = goalAt ?? range.min;
  const info = macroBar(value, lo, neverAbove ? Infinity : range.max);
  // "left" view: grams still to go to the low end of the range (0 inside it), "over by" past the top of it
  const text = value == null ? '\u2013' : left ? (info?.state === 'above' ? t('food.overG', { n: Math.round(value - range.max) }) : t('food.leftG', { n: Math.max(0, Math.round(lo - value)) })) : `${fmtG(value)}${partial ? '+' : ''}`;
  const tail = left ? '' : `\u00a0/ ${range.min}\u2013${range.max}\u00a0g`;
  return (
    <div className={`bar${info ? '' : ' bar--plain'}`} data-testid={testId} data-state={info?.state}>
      <div className="bar__head">
        <span>{label}</span>
        <span className={`ui-muted bar__val${info?.state === 'above' ? ' bar__val--above' : ''}`}>
          {info?.state === 'in' && <Check className="bar__tick" size={16} style={{ strokeWidth: 'var(--stroke-icon)' }} role="img" aria-label={t('food.onTarget')} />}
          {text}{tail}
        </span>
      </div>
      <div className="ui-progress" role="progressbar" aria-label={label} aria-valuenow={Math.round(value ?? 0)} aria-valuemin={0} aria-valuemax={Math.round(lo)}>
        <span className={info?.state === 'in' ? 'is-in' : undefined} style={{ width: `${info?.fillPct ?? 0}%` }} />
      </div>
    </div>
  );
}

/** Vegetarian targets and where to get them: iron, B12, zinc, omega-3 (ALA) and calcium. */
function VegWhy({ targets }: { targets: Partial<Record<NutrientKey, Target>> }) {
  const { t } = useTranslation();
  return (
    <div className="summary__veg" data-testid="why-veg">
      <p className="summary__vegtitle">{t('food.veg.title')}</p>
      {VEG_FOCUS.map((k) => <p key={k} className="ui-muted" data-testid={`why-veg-${k}`}>{t(`food.veg.${k}`, { amount: targets[k]?.amount })}</p>)}
    </div>
  );
}

/** Optional refinement inside Why?: only shown while no weight is known anywhere (ask once, dismissible). */
function WeightPrompt() {
  const { t } = useTranslation();
  const q = useAskOnce('weight');
  const [kg, setKg] = useState('');
  const [show, setShow] = useState(false);
  const n = Number(kg.replace(',', '.'));
  if (!q.pending) return null;
  if (!show) return (
    <Disclosure className="weight__ask" open={false} onToggle={() => setShow(true)} testId="weight-ask">{t('food.weightPrompt')}</Disclosure>
  );
  return (
    <form className="weight" data-testid="weight-prompt" onSubmit={(e) => { e.preventDefault(); if (n >= 25 && n <= 300) void q.answer({ weightKg: n }); }}>
      <label htmlFor="weight-kg" className="weight__label">{t('food.weightPrompt')}</label>
      <div className="weight__row">
        <input id="weight-kg" className="ui-input weight__input" type="number" inputMode="decimal" min={25} max={300} step="0.1" placeholder="kg" aria-label={t('food.weightLabel')} value={kg} onChange={(e) => setKg(e.target.value)} />
        <Button type="submit" variant="primary" size="sm" disabled={!(n >= 25 && n <= 300)}>{t('food.weightSave')}</Button>
        <Button size="sm" onClick={() => void q.dismiss()}>{t('food.weightNot')}</Button>
      </div>
      <span className="ui-muted">{t('food.weightNote')}</span>
    </form>
  );
}

/** DNA guidance inside Why?: caffeine, free sugar and omega-3 only where DNA changes them, each with its gene line. */
function DnaExtras({ extras, recs }: { extras: ReturnType<typeof nutritionExtras>; recs: ReturnType<typeof useDnaRecs> }) {
  const { t } = useTranslation();
  const rows = ([['caffeine', extras.caffeineMgMax], ['sugar', extras.addedSugarGMax], ['omega', extras.dhaEpaMg]] as const).filter(([, n]) => n);
  const early = recs.early.filter((r) => r.target.startsWith('nutrition.targets.'));
  if (!rows.length && !early.length) return null;
  return (
    <>
      {rows.map(([k, n]) => (
        <div key={k} className="summary__dna" data-testid={`dna-${k}`}>
          <p>{t(`dnarec.${k}`, { amount: Math.round(n!.amount), baseline: Math.round(n!.baseline) })}</p>
          <RecReason recs={[n!.rec]} />
        </div>
      ))}
      {rows.length > 0 && <p className="ui-muted">{t('dnarec.note')}</p>}
      <RecReason recs={early} early />
    </>
  );
}
