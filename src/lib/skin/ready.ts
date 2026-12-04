import type { SkinProduct, SkinProductType, SkinType } from '../db/entities.ts';
import { isoWeekday, parseDate } from '../recurrence.ts';
import { nightOfType } from './catalog.ts';
import type { PlannedNight } from './plan.ts';

/** Strong actives start slowly (once a week) with sensitive skin, like the DNA "start slowly": the one skin-type answer that changes the plan. */
export const slowStartFor = (dnaSlow: boolean, skinType: SkinType | undefined): boolean => dnaSlow || skinType === 'sensitive';

/** The ISO weekdays (Mon = 1) a product's active night happens on in the plan; empty for a product that is not an active night. */
export function activeDays(plan: readonly PlannedNight[], type: SkinProductType): number[] {
  const night = nightOfType(type);
  if (!night) return [];
  return [...new Set(plan.filter((p) => p.night === night).map((p) => isoWeekday(parseDate(p.date))))].sort((a, b) => a - b);
}

export interface PreviewStep { type: SkinProductType; /** absent = a basic she has no product for yet */ product?: SkinProduct }
/**
 * The whole routine for the "Your routine" preview and the Plan counts: her products in layering order (every active, not just tonight's), plus a plain
 * step for a missing cleanser, moisturiser and (morning) SPF. Same placeholders as `buildRoutine`.
 */
export function previewSteps(list: readonly SkinProduct[], when: 'am' | 'pm', gone: (type: SkinProductType) => boolean = () => false): PreviewStep[] {
  const steps: PreviewStep[] = list.map((p) => ({ type: p.type, product: p }));
  if (!steps.some((s) => s.type === 'cleanser') && !gone('cleanser')) steps.unshift({ type: 'cleanser' });
  if (!steps.some((s) => s.type === 'moisturiser') && !gone('moisturiser')) { const i = steps.findIndex((s) => s.type === 'oil' || s.type === 'spf'); steps.splice(i < 0 ? steps.length : i, 0, { type: 'moisturiser' }); }
  if (when === 'am' && !steps.some((s) => s.type === 'spf') && !gone('spf')) steps.push({ type: 'spf' });
  return steps;
}
