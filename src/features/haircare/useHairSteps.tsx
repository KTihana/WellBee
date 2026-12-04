import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { logService } from '../../lib/log';
import type { HairKind, HairProduct } from '../../lib/db/hair-entities.ts';
import { placeAt, productIndex, reorderVisible } from '../../lib/skin/move.ts';
import { effective, insertByRank } from '../../lib/hair/suggest.ts';
import { addToShelf } from '../products/actions.ts';
import { fullName } from '../products/draft.ts';
import { StepHowTo } from './StepHowTo.tsx';
import type { StepKey } from '../../lib/hair/routine.ts';
import { StepSheet } from '../routine/StepSheet.tsx';
import type { DragPos } from '../routine/useRowDrag.ts';
import { removedToast } from '../routine/undo.ts';
import { removeBasic, saveRoutine, setStepDays } from './actions.ts';
import type { Hair } from './hooks.ts';
import './strings.ts';

export const PLAIN = ['massage', 'protect', 'heatTool'];
const ProductSheet = lazy(() => import('./ProductSheet.tsx'));
const AddProductSheet = lazy(() => import('../products/AddProductSheet.tsx'));

/** Editing the Hair care routines inline (Wash day, Light day): the one step sheet, drag to reorder, swap and remove with Undo. Same storage as before. Shared by the Today card and the Plan tab. */
export function useHairSteps(hair: Hair, skip?: (k: HairKind, id: string) => { skipped: boolean; onToggle: () => void } | undefined) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<HairProduct | null>(null);
  const [sheet, setSheet] = useState<{ k: HairKind; id?: string; basic?: string } | null>(null);
  const [adding, setAdding] = useState<{ k: HairKind; type?: string; replaces?: string } | null>(null);
  const all = hair.allProducts ?? hair.products;
  const lists: Record<HairKind, HairProduct[]> = { wash: effective(hair.products, 'wash', hair.saved.wash, hair.ranOut), light: effective(hair.products, 'light', hair.saved.light, hair.ranOut) };
  const save = (k: HairKind, list: HairProduct[], products: readonly HairProduct[] = all) => saveRoutine(k, list, hair.saved[k], products);
  const daysOf = (k: HairKind, id: string) => hair.saved[k]?.days?.[id];
  const drop = (rows: Record<HairKind, { id?: string }[]>) => (from: DragPos, to: DragPos) => {
    const k = from.list as HairKind; const id = rows[k][from.i]?.id; const tk = to.list as HairKind;
    const p = lists[k].find((x) => x.id === id);
    if (p && tk === k) void save(k, placeAt(lists[k], p, productIndex(rows[k], to.i, id)));
  };
  const reorderToday = (k: HairKind, rowIds: string[]) => (from: DragPos, to: DragPos) => {
    const ids = rowIds.slice(); const [m] = ids.splice(from.i, 1); ids.splice(Math.min(to.i, ids.length), 0, m);
    const inList = (id: string) => lists[k].some((p) => p.id === id);
    void save(k, reorderVisible(lists[k], rowIds.filter(inList), ids.filter(inList)));
  };
  const basicName = (type: string) => t(`hair.step.${type}.name`);
  const open = (k: HairKind, id: string) => setSheet({ k, id });
  const openBasic = (k: HairKind, type: string) => setSheet({ k, basic: type });
  const remove = (k: HairKind, id: string) => { const before = lists[k]; const p = before.find((x) => x.id === id); if (!p) return; void save(k, before.filter((x) => x.id !== id)); removedToast(t('routine.editor.stepRemoved', { name: p.name }), () => void save(k, before)); };
  const removeBasicStep = (k: HairKind, type: string) => void removeBasic(k, type, basicName(type), lists[k], hair.saved[k], hair.products);
  const openAdd = (k: HairKind) => setSheet({ k });
  const cur = sheet?.id ? lists[sheet.k].find((p) => p.id === sheet.id) : undefined;
  const node = (
    <>
      {sheet && !sheet.basic && (cur || !sheet.id) && (
        <StepSheet key={`${sheet.k}:${sheet.id ?? 'new'}`} prefix="hair" open onClose={() => setSheet(null)} mode={cur ? 'edit' : 'add'}
          title={cur ? fullName(cur.name, cur.info?.brand) : t('routine.step.add')} currentId={cur?.id} extra={cur ? <StepHowTo stepKey={cur.type as StepKey} product={cur} prefix="hair-step" /> : undefined}
          options={cur ? all.slice().sort((a, b) => (a.type === cur.type ? -1 : b.type === cur.type ? 1 : 0)).map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) })) : all.map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) }))}
          onPick={async (id) => {
            const p = all.find((x) => x.id === id); if (!p) return;
            const onShelf = hair.products.some((x) => x.id === p.id);
            if (!onShelf) {
              await logService('hairShelf').create({ id: p.id, name: p.name, type: p.type ?? 'scalp', info: p.info });
            }
            const dedup = (arr: HairProduct[]) => arr.filter((x, i) => arr.findIndex((y) => y.id === x.id) === i);
            const nextList = cur
              ? dedup(lists[sheet.k].map((x) => (x.id === cur.id ? p : x)))
              : insertByRank(lists[sheet.k].filter((x) => x.id !== p.id), p, sheet.k);
            await save(sheet.k, nextList, onShelf ? all : [...all, p]);
            setSheet(null);
          }}
          onAddNew={() => { const s = sheet; setSheet(null); setAdding({ k: s.k, type: cur?.type, replaces: cur?.id }); }}
          days={cur ? { value: daysOf(sheet.k, cur.id), autoText: cur.type === 'mask' || cur.type === 'oil' ? t('routine.editor.auto') : undefined, onChange: (d) => void setStepDays(sheet.k, cur.id, d, lists[sheet.k], hair.saved[sheet.k], all) } : undefined}
          skip={cur ? skip?.(sheet.k, cur.id) : undefined}
          onRemove={cur ? () => remove(sheet.k, cur.id) : undefined} onEditProduct={cur ? () => { setEditing(cur); setSheet(null); } : undefined} />
      )}
      {sheet?.basic && (
        <StepSheet key={`${sheet.k}:basic:${sheet.basic}`} prefix="hair" open onClose={() => setSheet(null)} mode="edit" title={basicName(sheet.basic)} noProduct={PLAIN.includes(sheet.basic)} extra={<StepHowTo stepKey={sheet.basic as StepKey} prefix="hair-step" />}
          options={all.slice().sort((a, b) => (a.type === sheet.basic ? -1 : b.type === sheet.basic ? 1 : 0)).map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) }))}
          onPick={async (id) => {
            const p = all.find((x) => x.id === id); if (!p) return;
            const onShelf = hair.products.some((x) => x.id === p.id);
            if (!onShelf) {
              await logService('hairShelf').create({ id: p.id, name: p.name, type: p.type ?? (sheet.basic as HairProduct['type']) ?? 'scalp', info: p.info });
            }
            await save(sheet.k, insertByRank(lists[sheet.k].filter((x) => x.id !== p.id), p, sheet.k), onShelf ? all : [...all, p]);
            setSheet(null);
          }}
          onAddNew={() => { const x = sheet; setSheet(null); setAdding({ k: x.k, type: x.basic }); }} skip={skip?.(sheet.k, sheet.basic!)} onRemove={() => removeBasicStep(sheet.k, sheet.basic!)} />
      )}
      {editing && <Suspense fallback={null}><ProductSheet open product={hair.products.find((p) => p.id === editing.id) ?? editing} today={hair.today} onClose={() => setEditing(null)} /></Suspense>}
      {adding && <Suspense fallback={null}><AddProductSheet kind="hair" type={adding.type} open onClose={() => setAdding(null)} onAddShelf={(d) => addToShelf('hair', d)} onAdded={(a) => { const p = a as unknown as HairProduct; const l = lists[adding.k]; void save(adding.k, adding.replaces ? l.map((x) => (x.id === adding.replaces ? p : x)) : insertByRank(l, p, adding.k)); }} /></Suspense>}
    </>
  );
  const addNew = (k: HairKind, type?: string) => setAdding({ k, type });
  return { lists, open, openBasic, openAdd, addNew, remove, removeBasicStep, drop, reorderToday, daysOf, node };
}
