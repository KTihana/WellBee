import type { TFunction } from 'i18next';
import type { TeethProduct, TeethSlot, TeethStep } from '../../lib/db/teeth-entities.ts';
import { STEP_PRODUCT } from '../../lib/teeth.ts';
import type { Teeth } from './data.ts';
import '../products/strings.ts';

/** The product a step uses: the one she picked for it, else the first on the shelf of a matching type (toothpaste before brush for the brush step). */
export function productOf(teeth: Teeth, slot: TeethSlot, step: TeethStep): TeethProduct | undefined {
  const id = teeth.chosen[slot]?.[step];
  const picked = id ? teeth.products.find((p) => p.id === id) : undefined;
  if (picked) return picked;
  for (const type of STEP_PRODUCT[step]) { const p = teeth.products.find((x) => x.type === type); if (p) return p; }
  return undefined;
}
/** The day a product was new: the exact day she gave, else the day it was put on the shelf. */
export const sinceOf = (p: TeethProduct): string => p.openedOn ?? p.createdAt.slice(0, 10);
export const stepName = (step: TeethStep, t: TFunction) => t(`teeth.step.${step}.name`);
/** The small line under a step: what it is (2 min, optional) and the product she uses. The evening brush also says spit, don't rinse. */
export function stepSub(teeth: Teeth, slot: TeethSlot, step: TeethStep, t: TFunction): string {
  const base = step === 'brush' && slot === 'pm' ? t('teeth.step.brushPm.sub') : t(`teeth.step.${step}.sub`);
  const p = productOf(teeth, slot, step);
  if (!p) { // nothing else to use: a used-up product (the one she picked, else one of the step's type) keeps the step visible as "Ran out"
    const id = teeth.chosen[slot]?.[step];
    const used = teeth.ranOut.find((x) => x.id === id) ?? teeth.ranOut.find((x) => STEP_PRODUCT[step].includes(x.type));
    if (used) return [base, used.name, t('ranOut.button')].filter(Boolean).join(' · ');
  }
  return [base, p?.name].filter(Boolean).join(' · ');
}
