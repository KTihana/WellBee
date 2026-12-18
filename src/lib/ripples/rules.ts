import type { FoodLogEntry, SupplementStackItem, TeaMeta } from '../db/entities.ts';
import type { NutrientKey } from '../foods/types.ts';
import { isVitCHerbalTea, isHighTanninTea } from '../teas/interactions.ts';

import type { RippleTimerKind } from './timers.ts';

export type RippleSeverity = 'good' | 'warn' | 'info';

export interface RippleItem {
  id: string;
  severity: RippleSeverity;
  /** i18n key under `ripples.*` */
  key: string;
  params?: Record<string, string | number>;
  /** Optional safe-window timer in minutes (e.g. 60 for Iron->Tea, 120 for Zinc/Calcium, 30 for Acid->Brush) */
  timerMinutes?: number;
  timerKind?: RippleTimerKind;
  /** Domain tags involved (e.g. ['supplements', 'teas']) */
  domains: string[];
}

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const RX_IRON = /\b(iron|zeljezo|ferro|ferrous|ferric|bisglycinate|hema|floradix)\b/i;
export const RX_ZINC = /\b(zinc|cink)\b/i;
export const RX_CALCIUM = /\b(calcium|kalcij)\b/i;
export const RX_MAGNESIUM = /\b(magnesium|magnezij)\b/i;
export const RX_THYROID = /\b(levothyroxine|euthyrox|thyroid|tiroksin|letrox)\b/i;
export const RX_FAT_SOLUBLE = /\b(vit(amin)?\.?\s*[deak]\d?|d3|k2|k2d3|d3k2|omega|epa|dha|fish\s*oil|riblje\s*ulje|alg(ae|a)|coq10|ubiquinol|astaxanthin|curcumin|kurkuma|lutein|resveratrol)\b/i;
export const RX_STIMULATING = /\b(b12|b-?12|b-?complex|b-?kompleks|rhodiola|coq10|ginseng|caffeine|kofein|matcha)\b/i;
export const RX_ACIDIC_DRINK = /\b(coffee|kava|espresso|cappuccino|latte|hibiscus|hibiskus|rosehip|sipak|lemon|limun|limunada|orange\s*juice|sok\s*od\s*naranc|grapefruit|grejp|citrus|soda|cola|kola|kombucha|vinegar|ocat|wine|vino|prosecco|matcha)\b/i;
export const RX_TANNIN_DRINK = /\b(coffee|kava|espresso|black\s*tea|crni\s*caj|green\s*tea|zeleni\s*caj|oolong|puerh|matcha|earl\s*grey|english\s*breakfast|chai)\b/i;

/** A meal/day counts as "fatty enough for fat-soluble vitamins" when any single entry has >= 8 g fat or total day fat >= 15 g. */
export function hasFattyMeal(entries: readonly Pick<FoodLogEntry, 'nutrients' | 'deletedAt'>[]): boolean {
  let totalFat = 0;
  for (const e of entries) {
    if (e.deletedAt) continue;
    const f = e.nutrients?.fat ?? 0;
    if (f >= 8) return true;
    totalFat += f;
  }
  return totalFat >= 15;
}

export function isAcidicFoodOrTea(name: string, teaType?: string): boolean {
  if (teaType === 'hibiscus' || teaType === 'fruit') return true;
  return RX_ACIDIC_DRINK.test(flat(name));
}

export function fatSolubleSupplements(supps: readonly Pick<SupplementStackItem, 'name'>[]): string[] {
  return supps.filter((s) => RX_FAT_SOLUBLE.test(flat(s.name))).map((s) => s.name);
}

/** Upper-limit safety check across combined food + supplement daily totals. */
export function upperLimitRipples(totals: Partial<Record<NutrientKey, number | null>>): RippleItem[] {
  const out: RippleItem[] = [];
  if ((totals.zn ?? 0) > 40) out.push({ id: 'ul-zn', severity: 'warn', key: 'ripples.ulZn', params: { val: Math.round(totals.zn!) }, domains: ['nutrition', 'supplements'] });
  if ((totals.se ?? 0) > 255) out.push({ id: 'ul-se', severity: 'warn', key: 'ripples.ulSe', params: { val: Math.round(totals.se!) }, domains: ['nutrition', 'supplements'] });
  if ((totals.vitD ?? 0) > 100) out.push({ id: 'ul-vitd', severity: 'warn', key: 'ripples.ulVitD', params: { val: Math.round(totals.vitD!) }, domains: ['nutrition', 'supplements'] });
  if ((totals.fe ?? 0) > 45) out.push({ id: 'ul-fe', severity: 'warn', key: 'ripples.ulFe', params: { val: Math.round(totals.fe!) }, domains: ['nutrition', 'supplements'] });
  return out;
}

/** Instant nudge when ticking a supplement. */
export function nudgeForSupplement(
  suppName: string,
  todayFoods: readonly Pick<FoodLogEntry, 'nutrients' | 'deletedAt'>[],
  hour: number = new Date().getHours(),
): RippleItem | null {
  const f = flat(suppName);
  if (RX_THYROID.test(f)) {
    return { id: 'nudge-thyroid', severity: 'warn', key: 'ripples.nudgeThyroid', timerMinutes: 240, timerKind: 'thyroid', domains: ['supplements', 'nutrition'] };
  }
  if (RX_IRON.test(f)) {
    return { id: 'nudge-iron', severity: 'info', key: 'ripples.nudgeIron', timerMinutes: 60, timerKind: 'iron-tea', domains: ['supplements', 'teas', 'nutrition'] };
  }
  if (RX_ZINC.test(f)) {
    return { id: 'nudge-zinc', severity: 'info', key: 'ripples.nudgeZinc', timerMinutes: 120, timerKind: 'zinc-space', domains: ['supplements', 'nutrition'] };
  }
  if (RX_CALCIUM.test(f)) {
    return { id: 'nudge-calcium', severity: 'info', key: 'ripples.nudgeCalcium', timerMinutes: 120, timerKind: 'calcium-space', domains: ['supplements', 'nutrition'] };
  }
  if (RX_FAT_SOLUBLE.test(f)) {
    if (hasFattyMeal(todayFoods)) {
      return { id: 'nudge-fat-boosted', severity: 'good', key: 'ripples.nudgeFatBoosted', domains: ['supplements', 'nutrition'] };
    }
    return { id: 'nudge-fat-need', severity: 'info', key: 'ripples.nudgeFatNeed', domains: ['supplements', 'nutrition'] };
  }
  if (RX_STIMULATING.test(f) && hour >= 15) {
    return { id: 'nudge-stim-late', severity: 'warn', key: 'ripples.nudgeStimLate', domains: ['supplements', 'sleep'] };
  }
  return null;
}

/** Instant nudge when logging a food or drink. */
export function nudgeForFood(
  entry: Pick<FoodLogEntry, 'name' | 'nutrients'>,
  takenSuppsToday: readonly Pick<SupplementStackItem, 'name'>[],
  hadFattyMealBefore: boolean,
): RippleItem | null {
  const f = flat(entry.name);
  if (isAcidicFoodOrTea(entry.name)) {
    return { id: 'nudge-acid-brush', severity: 'info', key: 'ripples.nudgeAcidBrush', timerMinutes: 30, timerKind: 'enamel-brush', domains: ['nutrition', 'teeth'] };
  }
  if (RX_TANNIN_DRINK.test(f)) {
    return {
      id: 'nudge-tea-iron',
      severity: takenSuppsToday.some((s) => RX_IRON.test(flat(s.name))) ? 'warn' : 'info',
      key: 'ripples.nudgeTeaIron',
      timerMinutes: 60,
      timerKind: 'tea-iron',
      domains: ['nutrition', 'teas', 'supplements'],
    };
  }
  const fat = entry.nutrients?.fat ?? 0;
  if (fat >= 8 && !hadFattyMealBefore && fatSolubleSupplements(takenSuppsToday).length > 0) {
    return { id: 'nudge-meal-boosts-vits', severity: 'good', key: 'ripples.nudgeMealBoostsVits', domains: ['nutrition', 'supplements'] };
  }
  return null;
}

/** Instant nudge when brewing a tea. */
export function nudgeForTea(
  teaName: string,
  teaType: string | undefined,
  takenSuppsToday: readonly Pick<SupplementStackItem, 'name'>[],
): RippleItem | null {
  const hasIron = takenSuppsToday.some((s) => RX_IRON.test(flat(s.name)));
  const meta: TeaMeta | undefined = teaType ? { teaType: teaType as TeaMeta['teaType'], form: 'loose', caffeine: 'none' } : undefined;
  if (isHighTanninTea(teaName, meta)) {
    return {
      id: 'nudge-tea-iron',
      severity: hasIron ? 'warn' : 'info',
      key: 'ripples.nudgeTeaIron',
      timerMinutes: 60,
      timerKind: 'tea-iron',
      domains: ['teas', 'supplements'],
    };
  }
  if (hasIron && isVitCHerbalTea(teaName, meta)) {
    return { id: 'nudge-tea-iron-boost', severity: 'good', key: 'ripples.nudgeTeaIronBoost', domains: ['teas', 'supplements'] };
  }
  if (isAcidicFoodOrTea(teaName, teaType)) {
    return { id: 'nudge-acid-brush', severity: 'info', key: 'ripples.nudgeAcidBrush', timerMinutes: 30, timerKind: 'enamel-brush', domains: ['teas', 'teeth'] };
  }
  return null;
}

export interface RippleContextInput {
  todayFoods: readonly FoodLogEntry[];
  takenSuppsToday: readonly SupplementStackItem[];
  combinedTotals: Partial<Record<NutrientKey, number | null>>;
  waterMl: number;
  sleepMinutes?: number;
  cyclePhase?: string;
  microneedlingRecovery?: boolean;
  lowLabs?: string[];
  activeTimerKinds?: readonly RippleTimerKind[];
}

/** Compute up to 4 calm, high-signal active ripples for Today's Connections card. */
export function computeActiveRipples(ctx: RippleContextInput): RippleItem[] {
  const out: RippleItem[] = [];
  const activeTimers = new Set(ctx.activeTimerKinds ?? []);

  // 1. Upper-limit safety guards first
  out.push(...upperLimitRipples(ctx.combinedTotals));

  // 2. Active enamel / iron / thyroid windows
  if (activeTimers.has('enamel-brush')) {
    out.push({ id: 'active-enamel', severity: 'info', key: 'ripples.activeEnamel', timerKind: 'enamel-brush', domains: ['teeth', 'nutrition'] });
  }
  if (activeTimers.has('iron-tea')) {
    out.push({ id: 'active-iron-tea', severity: 'info', key: 'ripples.activeIronTea', timerKind: 'iron-tea', domains: ['supplements', 'teas'] });
  }
  if (activeTimers.has('tea-iron')) {
    out.push({ id: 'active-tea-iron', severity: 'info', key: 'ripples.activeTeaIron', timerKind: 'tea-iron', domains: ['teas', 'supplements'] });
  }
  if (activeTimers.has('zinc-space')) {
    out.push({ id: 'active-zinc-space', severity: 'info', key: 'ripples.activeZincSpace', timerKind: 'zinc-space', domains: ['supplements', 'nutrition'] });
  }
  if (activeTimers.has('calcium-space')) {
    out.push({ id: 'active-calcium-space', severity: 'info', key: 'ripples.activeCalciumSpace', timerKind: 'calcium-space', domains: ['supplements', 'nutrition'] });
  }
  if (activeTimers.has('thyroid')) {
    out.push({ id: 'active-thyroid', severity: 'warn', key: 'ripples.activeThyroid', timerKind: 'thyroid', domains: ['supplements', 'nutrition'] });
  }

  // 3. Fat-soluble vitamins <-> fatty meal
  const fatSupps = fatSolubleSupplements(ctx.takenSuppsToday);
  if (fatSupps.length > 0) {
    if (hasFattyMeal(ctx.todayFoods)) {
      out.push({ id: 'web-fat-boosted', severity: 'good', key: 'ripples.webFatBoosted', domains: ['supplements', 'nutrition'] });
    } else {
      out.push({ id: 'web-fat-need', severity: 'info', key: 'ripples.webFatNeed', domains: ['supplements', 'nutrition'] });
    }
  }

  // 4. High fiber + low water
  const fibre = ctx.combinedTotals.fibre ?? 0;
  if (fibre >= 22 && ctx.waterMl < 1200) {
    out.push({ id: 'web-fiber-water', severity: 'info', key: 'ripples.webFiberWater', params: { g: Math.round(fibre) }, domains: ['nutrition', 'water', 'gut'] });
  }

  // 5. Microneedling recovery <-> nutrition/sleep
  if (ctx.microneedlingRecovery) {
    out.push({ id: 'web-needling', severity: 'good', key: 'ripples.webNeedling', domains: ['skincare', 'nutrition', 'sleep'] });
  }

  // 6. Short sleep recovery
  if (ctx.sleepMinutes != null && ctx.sleepMinutes > 0 && ctx.sleepMinutes < 390) {
    out.push({ id: 'web-short-sleep', severity: 'info', key: 'ripples.webShortSleep', domains: ['sleep', 'fitness', 'nutrition'] });
  }

  // 7. Cycle phase focus
  if (ctx.cyclePhase === 'menstrual') {
    out.push({ id: 'web-cycle-menstrual', severity: 'info', key: 'ripples.webCycleMenstrual', domains: ['cycle', 'nutrition', 'teas'] });
  }

  // 8. Low lab markers
  if (ctx.lowLabs && ctx.lowLabs.length > 0) {
    out.push({ id: 'web-low-lab', severity: 'info', key: 'ripples.webLowLab', params: { name: ctx.lowLabs[0] }, domains: ['labs', 'nutrition', 'supplements'] });
  }

  return out.slice(0, 4);
}
