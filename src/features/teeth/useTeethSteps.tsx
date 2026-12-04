import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TeethProduct, TeethSlot, TeethStep } from '../../lib/db/teeth-entities.ts';
import { STEPS, STEP_PRODUCT } from '../../lib/teeth.ts';
import { addToShelf } from '../products/actions.ts';
import { StepSheet } from '../routine/StepSheet.tsx';
import type { DragPos } from '../routine/useRowDrag.ts';
import { removedToast } from '../routine/undo.ts';
import { saveRoutine } from './actions.ts';
import type { Teeth } from './data.ts';
import { stepName } from './rows.ts';
import './strings.ts';

const AddProductSheet = lazy(() => import('../products/AddProductSheet.tsx'));

/** Editing the Teeth routines inline (Morning, After lunch, Evening): the shared step sheet, drag to reorder, remove with Undo. Used by the Today card and the Plan tab. */
export function useTeethSteps(teeth: Teeth, skip?: (slot: TeethSlot, step: TeethStep) => { skipped: boolean; onToggle: () => void } | undefined) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<{ slot: TeethSlot; step?: TeethStep } | null>(null);
  const [adding, setAdding] = useState<{ slot: TeethSlot; step: TeethStep; type: string } | null>(null);
  const save = (slot: TeethSlot, steps: TeethStep[]) => saveRoutine(slot, steps, teeth.chosen[slot]);
  const remove = (slot: TeethSlot, step: TeethStep) => {
    const before = teeth.steps(slot);
    void save(slot, before.filter((s) => s !== step));
    removedToast(t('routine.editor.stepRemoved', { name: stepName(step, t) }), () => void save(slot, before));
  };
  const drop = (from: DragPos, to: DragPos) => {
    const slot = from.list as TeethSlot; const list = teeth.steps(slot).slice();
    const [m] = list.splice(from.i, 1); list.splice(Math.min(to.i, list.length), 0, m);
    void save(slot, list);
  };
  const open = (slot: TeethSlot, step: TeethStep) => setSheet({ slot, step });
  const openAdd = (slot: TeethSlot) => setSheet({ slot });
  const cur = sheet?.step;
  const options = (slot: TeethSlot, step: TeethStep) => teeth.products.filter((p) => STEP_PRODUCT[step].includes(p.type)).map((p: TeethProduct) => ({ id: p.id, name: p.name }));
  const node = (
    <>
      {sheet && cur && (
        <StepSheet key={`${sheet.slot}:${cur}`} prefix="teeth" open onClose={() => setSheet(null)} mode="edit" title={stepName(cur, t)} noProduct={!STEP_PRODUCT[cur].length}
          options={options(sheet.slot, cur)} currentId={teeth.chosen[sheet.slot]?.[cur]}
          onPick={(id) => void saveRoutine(sheet.slot, teeth.steps(sheet.slot), { ...teeth.chosen[sheet.slot], [cur]: id })}
          onAddNew={() => { const s = sheet; setSheet(null); setAdding({ slot: s.slot, step: cur, type: STEP_PRODUCT[cur][0] }); }}
          skip={skip?.(sheet.slot, cur)} onRemove={() => remove(sheet.slot, cur)} />
      )}
      {sheet && !cur && (
        <StepSheet key={`${sheet.slot}:add`} prefix="teeth" open onClose={() => setSheet(null)} mode="add" title={t('teeth.step2.addTitle')} choiceLabel={t('teeth.step2.addTitle')}
          options={STEPS.filter((s) => !teeth.steps(sheet.slot).includes(s)).map((s) => ({ id: s, name: stepName(s, t) }))}
          onPick={(id) => void save(sheet.slot, [...teeth.steps(sheet.slot), id as TeethStep])} onAddNew={() => undefined} />
      )}
      {adding && <Suspense fallback={null}><AddProductSheet kind="teeth" type={adding.type} open onClose={() => setAdding(null)} onAddShelf={(d) => addToShelf('teeth', d)}
        onAdded={(p) => void saveRoutine(adding.slot, teeth.steps(adding.slot), { ...teeth.chosen[adding.slot], [adding.step]: p.id })} /></Suspense>}
    </>
  );
  return { open, openAdd, remove, drop, node };
}
