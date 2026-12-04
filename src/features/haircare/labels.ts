import type { TFunction } from 'i18next';
import type { RoutineStep } from '../../lib/hair/routine.ts';
import { typeIsObvious } from '../../lib/products/obvious.ts';
import { phaseHeadings, stateOfType, stepLine } from '../../lib/hair/howTo.ts';

/** What a step is called: "Shampoo", "Scalp massage" ... (used when no shelf product backs it, and as the kicker in the guided routine). */
export const stepLabel = (s: RoutineStep, t: TFunction): string => t(`hair.step.${s.key}.name`);
/** The small line under a hair step's product: its type, or "Ran out" while the product is used up. */
export const hairSub = (p: { type: string; name?: string; ranOutAt?: string }, t: TFunction): string => (p.ranOutAt ? t('ranOut.button') : p.name && typeIsObvious(p.name, `hair.type.${p.type}`) ? '' : t(`hair.type.${p.type}`));
/** A step row's text: the product's "Ran out" while it is used up, else the one how-to line (state, where, time; the product's own directions win). */
export const hairRowText = (s: RoutineStep, t: TFunction): { sub?: string; how?: string } => (s.product?.ranOutAt ? { sub: t('ranOut.button') } : { how: stepLine(s.key, s.product, t) });
import '../products/strings.ts';
import './howStrings.ts';
/** The subheading above each wash-day step where the hair state changes (before the shower, in the shower, after the towel, on dry hair); undefined for the rest and for other days. */
export const phaseGroups = (steps: readonly RoutineStep[], wash: boolean, t: TFunction): (string | undefined)[] => phaseHeadings(steps).map((p) => (wash && p ? t(`hair.how.phase.${p}`) : undefined));
/** The short tag of a shelf product: the hair it goes on (Wet / Damp / Dry / Damp or dry). */
export const stateTag = (p: { type: string; name: string; info?: unknown }, t: TFunction): string | undefined => { const st = stateOfType(p.type, p as never); return st ? t(`hair.how.tag.${st}`) : undefined; };
