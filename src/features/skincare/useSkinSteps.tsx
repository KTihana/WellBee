import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { logService } from '../../lib/log';
import type { DateKey, SkinProduct, SkinProductType } from '../../lib/db/entities.ts';
import { reorderVisible, productIndex } from '../../lib/skin/move.ts';
import { activeDays } from '../../lib/skin/ready.ts';
import { effective, eligible, forNight, insertByRank, type When } from '../../lib/skin/suggest.ts';
import { addToShelf } from '../products/actions.ts';
import { fullName } from '../products/draft.ts';
import { daysText } from '../routine/dates.ts';
import { StepSheet } from '../routine/StepSheet.tsx';
import type { DragPos } from '../routine/useRowDrag.ts';
import { removedToast } from '../routine/undo.ts';
import { moveStepTo, removeBasic, saveRoutine, setStepDays } from './actions.ts';
import { syncDayAdd } from './dayStore.ts';
import type { Skin } from './hooks.ts';
import './strings.ts';
import './nightStrings.ts';

const ProductSheet = lazy(() => import('./ProductSheet.tsx'));
const AddProductSheet = lazy(() => import('../products/AddProductSheet.tsx'));
/** the step key a basic step (no product yet) has on the card */
const BASIC_KEY: Record<string, string> = { cleanser: 'cleanse', moisturiser: 'moisturise', spf: 'spf' };
const isActive = (p: SkinProduct) => p.type === 'retinoid' || p.type === 'aha' || p.type === 'scrub' || p.type === 'azelaic';

/**
 * Editing the Skin care routines inline: the one step sheet (open a step, or add one), drag-and-drop (reorder, and Morning <-> Evening), swap and remove with Undo.
 * Shared by the Today card and the Plan tab. Same storage as before (`routine:am` / `routine:pm` records, the product's Use), nothing to migrate.
 */
export function useSkinSteps(skin: Skin, skip?: (w: When, id: string) => { skipped: boolean; onToggle: () => void } | undefined, date?: DateKey) {
  const { t, i18n } = useTranslation();
  const [sheet, setSheet] = useState<{ w: When; id?: string; basic?: SkinProductType } | null>(null);
  const [editing, setEditing] = useState<SkinProduct | null>(null);
  const [adding, setAdding] = useState<{ w: When; type?: string; replaces?: string } | null>(null);
  const lists: Record<When, SkinProduct[]> = { am: effective(skin.routineProducts, 'am', skin.saved.am, skin.ranOut), pm: effective(skin.routineProducts, 'pm', skin.saved.pm, skin.ranOut) };
  const save = (w: When, list: SkinProduct[]) => saveRoutine(w, list, skin.saved[w], skin.allProducts ?? skin.products);
  const plan = skin.nights(skin.today, 7);

  /** the sub line of a step: how it is used, and its days (an active's come from the plan) */
  const daysOf = (w: When, p: SkinProduct): string => {
    const own = skin.saved[w]?.days?.[p.id];
    const d = own?.length ? own : isActive(p) ? activeDays(plan, p.type) : [];
    if (d.length >= 5 && d.length < 7) return t(w === 'pm' ? 'skin.level.nightsWk' : 'skin.level.daysWk', { count: d.length }); // five or more: a short count keeps the row on one line
    return d.length && d.length < 7 ? daysText(d, i18n.language, '') : '';
  };
  const drop = (rows: Record<When, { id?: string }[]>) => (from: DragPos, to: DragPos) => {
    const fw = from.list as When, tw = to.list as When;
    const id = rows[fw][from.i]?.id;
    if (id) void moveStepTo(skin, lists, id, fw, tw, productIndex(rows[tw], to.i, id));
  };
  /** Today: she sees one routine and only tonight's steps; reorder those inside the whole list */
  const reorderToday = (w: When, rowIds: string[]) => (from: DragPos, to: DragPos) => {
    const ids = rowIds.slice(); const [m] = ids.splice(from.i, 1); ids.splice(Math.min(to.i, ids.length), 0, m);
    const inList = (id: string) => lists[w].some((p) => p.id === id);
    void save(w, reorderVisible(lists[w], rowIds.filter(inList), ids.filter(inList)));
  };
  const BASIC: Record<string, string> = { cleanser: 'cleanse', moisturiser: 'moisturise', spf: 'spf' };
  const basicName = (type: string) => t(`skin.step.${BASIC[type]}.name`);
  const open = (w: When, id: string) => setSheet({ w, id });
  const openBasic = (w: When, type: SkinProductType) => setSheet({ w, basic: type });
  /** swipe or the sheet's trash: the step leaves this routine (a product goes back to the shelf list as a spare); Undo puts it back */
  const remove = (w: When, id: string) => {
    const before = lists[w];
    const p = before.find((x) => x.id === id);
    if (!p) return;
    const wasDayAdded = !!(date && skin.dayOv[date]?.added[w]?.includes(id));
    void save(w, before.filter((x) => x.id !== id));
    if (wasDayAdded && date) void syncDayAdd(date, w, id, false);
    removedToast(t('routine.editor.stepRemoved', { name: p.name }), () => {
      void save(w, before);
      if (wasDayAdded && date) void syncDayAdd(date, w, id, true);
    });
  };
  const removeBasicStep = (w: When, type: SkinProductType) => void removeBasic(w, type, basicName(type), lists[w], skin.saved[w], skin.products);
  const openAdd = (w: When) => setSheet({ w });
  const startAdd = (w: When, type?: string, replaces?: string) => { setSheet(null); setAdding({ w, type, replaces }); };

  const cur = sheet?.id ? lists[sheet.w].find((p) => p.id === sheet.id) : undefined;
  const node = (
    <>
      {sheet && !sheet.basic && (cur || !sheet.id) && (
        <StepSheet key={`${sheet.w}:${sheet.id ?? 'new'}`} prefix="skin" open onClose={() => setSheet(null)} mode={cur ? 'edit' : 'add'}
          title={cur ? fullName(cur.name, cur.info?.brand) : t('routine.step.add')} currentId={cur?.id}
          options={cur ? (skin.allProducts ?? skin.products).slice().sort((a, b) => (a.type === cur.type ? -1 : b.type === cur.type ? 1 : 0)).map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) })) : (skin.allProducts ?? skin.products).map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) }))}
          onPick={async (id) => {
            const all = skin.allProducts ?? skin.products;
            const p = all.find((x) => x.id === id); if (!p) return;
            const targetWhen = sheet.w;
            const otherWhen: When = targetWhen === 'am' ? 'pm' : 'am';
            const onShelf = skin.products.some((x) => x.id === p.id);
            const inOther = lists[otherWhen].some((x) => x.id === p.id) || p.use === otherWhen || p.use === 'both';
            const nextUse: When | 'both' = inOther ? 'both' : targetWhen;

            if (!onShelf) {
              await logService('skinShelf').create({
                id: p.id,
                name: p.name,
                type: p.type ?? 'other',
                use: nextUse,
                area: p.area,
                info: p.info,
              });
            } else if (!eligible(p, targetWhen) || (nextUse === 'both' && p.use !== 'both')) {
              await logService('skinShelf').update(p.id, { use: nextUse });
            }

            const updatedUse = !eligible(p, targetWhen) ? nextUse : (p.use ?? targetWhen);
            const updatedP: SkinProduct = { ...p, use: updatedUse };
            const updatedAll = all.map((x) => (x.id === p.id ? updatedP : x));
            if (!onShelf) updatedAll.push(updatedP);

            const dedup = (arr: SkinProduct[]) => arr.filter((x, i) => arr.findIndex((y) => y.id === x.id) === i);
            const nextList = cur
              ? dedup(lists[targetWhen].map((x) => (x.id === cur.id ? updatedP : x)))
              : insertByRank(lists[targetWhen].filter((x) => x.id !== updatedP.id), updatedP);

            await saveRoutine(targetWhen, nextList, skin.saved[targetWhen], updatedAll);
            if (date && targetWhen === 'pm') {
              const tonight = skin.nights(date, 1)[0]?.night ?? 'C';
              if (forNight([updatedP], tonight, 'pm', skin.alsoPm(date)).length === 0) {
                await syncDayAdd(date, 'pm', updatedP.id, true);
              }
            }
            setSheet(null);
          }}
          onAddNew={() => startAdd(sheet.w, cur?.type, cur?.id)}
          days={cur ? { value: skin.saved[sheet.w]?.days?.[cur.id], autoText: isActive(cur) ? t('routine.editor.auto') : undefined, onChange: (d) => void setStepDays(sheet.w, cur.id, d, lists[sheet.w], skin.saved[sheet.w], skin.allProducts ?? skin.products) } : undefined}
          when={cur ? { value: sheet.w, onChange: (w) => { void moveStepTo(skin, lists, cur.id, sheet.w, w, lists[w].length); setSheet(null); } } : undefined}
          skip={cur ? skip?.(sheet.w, cur.id) : undefined}
          onRemove={cur ? () => remove(sheet.w, cur.id) : undefined} onEditProduct={cur ? () => { setEditing(cur); setSheet(null); } : undefined} />
      )}
      {sheet?.basic && (
        <StepSheet key={`${sheet.w}:basic:${sheet.basic}`} prefix="skin" open onClose={() => setSheet(null)} mode="edit" title={basicName(sheet.basic)}
          options={(skin.allProducts ?? skin.products).slice().sort((a, b) => (a.type === sheet.basic ? -1 : b.type === sheet.basic ? 1 : 0)).map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand) }))}
          onPick={async (id) => {
            const all = skin.allProducts ?? skin.products;
            const p = all.find((x) => x.id === id); if (!p) return;
            const onShelf = skin.products.some((x) => x.id === p.id);
            if (!onShelf) {
              await logService('skinShelf').create({ id: p.id, name: p.name, type: p.type ?? sheet.basic ?? 'other', use: sheet.w, area: p.area, info: p.info });
            }
            const updatedAll = onShelf ? all : [...all, { ...p, use: sheet.w }];
            await saveRoutine(sheet.w, insertByRank(lists[sheet.w].filter((x) => x.id !== p.id), p), skin.saved[sheet.w], updatedAll);
            setSheet(null);
          }}
          onAddNew={() => startAdd(sheet.w, sheet.basic)} skip={skip?.(sheet.w, BASIC_KEY[sheet.basic] ?? sheet.basic)} onRemove={() => removeBasicStep(sheet.w, sheet.basic!)} />
      )}
      {editing && <Suspense fallback={null}><ProductSheet open product={skin.products.find((p) => p.id === editing.id) ?? editing} today={skin.today} onClose={() => setEditing(null)} /></Suspense>}
      {adding && <Suspense fallback={null}><AddProductSheet kind="skin" type={adding.type} open onClose={() => setAdding(null)} onAddShelf={(d) => addToShelf('skin', d)} onAdded={(a) => { const p = a as unknown as SkinProduct; const l = lists[adding.w]; void save(adding.w, adding.replaces ? l.map((x) => (x.id === adding.replaces ? p : x)) : insertByRank(l, p)); }} /></Suspense>}
    </>
  );
  const addNew = (w: When, type?: string) => setAdding({ w, type });
  return { lists, open, openBasic, openAdd, addNew, remove, removeBasicStep, drop, reorderToday, daysOf, node };
}
