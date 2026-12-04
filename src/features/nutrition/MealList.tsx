import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type Announcements } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import { StackedMacroBar, SwipeRow } from '../../components/ui';
import type { DateKey, FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import { MEALS, displayName } from './diary.ts';
import { mealKcal, neighbourMeal } from './entryEdit.ts';
import { fmtKcal } from './calorieStrings.ts';
import { splitOf, sumMacros } from './macroSplit.ts';
import { moveEntry, removeEntry } from './actions.ts';
import { amountText } from './pieces.ts';
import { useFoodUi } from './ui.ts';
import './mealStrings.ts';
import './diaryStrings.ts';

const nameOf = (e: FoodLogEntry) => (e.source === 'eating-out' ? e.name : displayName(e.name, e.foodRef?.kind === 'food' ? e.foodRef.id : undefined));
const collide: CollisionDetection = (args) => { const p = pointerWithin(args); return p.length ? p : rectIntersection(args); };

function RowText({ e }: { e: FoodLogEntry }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="meal__text">
        <span className="meal__name">{nameOf(e)}</span>
        <span className="ui-muted">{e.source === 'eating-out' && e.eatingOut ? `${t('food.out.estimated')} · ${e.eatingOut.kcal[0]}-${e.eatingOut.kcal[1]} ${t('food.kcal')}` : e.quick ? `${t('food.quick.row')}${e.time ? ` · ${e.time}` : ''}` : `${amountText(e, (k, o) => t(k, o))}${e.time ? ` · ${e.time}` : ''}`}</span>
      </span>
      <span className="meal__kcal">{e.source === 'eating-out' ? '~' : ''}{fmtKcal(Math.round(e.kcal))} {t('food.kcal')}</span>
    </>
  );
}

interface RowProps {
  e: FoodLogEntry; anyDragging: boolean; revealed: boolean; setRevealed: (id: string | null) => void;
  onEdit: (e: FoodLogEntry) => void; onRemove: (e: FoodLogEntry) => void; onStep: (e: FoodLogEntry, step: -1 | 1) => void; guard: { current: boolean };
}

/** One logged item: tap = edit; long-press / mouse drag = move; swipe / hover icon / Delete = remove (SwipeRow); Alt+arrows = move (keyboard). */
function EntryRow({ e, anyDragging, revealed, setRevealed, onEdit, onRemove, onStep, guard }: RowProps) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: e.id });
  const key = (ev: React.KeyboardEvent) => {
    if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { ev.preventDefault(); onStep(e, ev.key === 'ArrowUp' ? -1 : 1); }
  };
  return (
    <SwipeRow id={e.id} revealed={revealed} setRevealed={setRevealed} onRemove={() => onRemove(e)} label={nameOf(e)} busy={anyDragging} guard={guard}
      frontRef={setNodeRef} frontProps={listeners} className={isDragging ? 'entry--lifted' : ''} testId="diary-entry">
      <button type="button" className="meal__row" data-testid="diary-item" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Delete" onClick={() => onEdit(e)} onKeyDown={key}>
        <RowText e={e} />
      </button>
    </SwipeRow>
  );
}

function MealSection({ meal, items, day, children }: { meal: MealSlot; items: FoodLogEntry[]; day: DateKey; children: React.ReactNode }) {
  const { t } = useTranslation();
  const food = useFoodUi();
  const { setNodeRef, isOver } = useDroppable({ id: meal });
  const kcal = mealKcal(items, meal);
  const sum = sumMacros(items);
  const split = splitOf(sum);
  return (
    <section ref={setNodeRef} className={`meal${isOver ? ' meal--over' : ''}`} aria-label={t(`food.meal.${meal}`)} data-testid={`meal-${meal}`}>
      <div className="meal__head">
        <h3 className="meal__title">{t(`food.meal.${meal}`)}</h3>
        <span className="meal__split">{items.length > 0 && <StackedMacroBar p={split.p} c={split.c} f={split.f} rest={split.rest} size="thin" label={t('food.mealSplit', { kcal: fmtKcal(kcal) })} testId="meal-split" />}</span>
        {items.length > 0 ? <span className="meal__total" data-testid="meal-kcal">{fmtKcal(kcal)} {t('food.kcal')}</span> : <span className="meal__none">{t('food.mealNone')}</span>}
        <button type="button" className="icon-btn" aria-label={t('food.addTo', { meal: t(`food.meal.${meal}`) })} onClick={() => food.show({ meal, date: day })} data-testid={`add-${meal}`}>
          <Plus className="nav-icon" aria-hidden="true" />
        </button>
      </div>
      {children}
    </section>
  );
}

interface Props { entries: FoodLogEntry[]; day: DateKey; onEdit: (e: FoodLogEntry) => void; }

/** The day's meals: sections are drop zones, rows are draggable (long-press on touch, drag with a mouse). */
export default function MealList({ entries, day, onEdit }: Props) {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const guard = useRef(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
  );
  const active = entries.find((e) => e.id === activeId) ?? null;

  const remove = (e: FoodLogEntry) => { setRevealed(null); void removeEntry(e.id); };
  const step = (e: FoodLogEntry, s: -1 | 1) => { const to = neighbourMeal(MEALS, e.meal, s); if (to) void moveEntry(e, to); };
  const end = (ev: DragEndEvent) => {
    setActiveId(null);
    guard.current = true; setTimeout(() => { guard.current = false; }, 120);
    const e = entries.find((x) => x.id === ev.active.id);
    const to = ev.over?.id as MealSlot | undefined;
    if (e && to && MEALS.includes(to)) void moveEntry(e, to);
  };
  const name = (id: unknown) => { const e = entries.find((x) => x.id === id); return e ? nameOf(e) : ''; };
  const mealName = (id: unknown) => t(`food.meal.${String(id)}`);
  const announcements: Announcements = {
    onDragStart: ({ active: a }) => t('food.pickedUp', { name: name(a.id) }),
    onDragOver: ({ over }) => (over ? t('food.overMeal', { meal: mealName(over.id) }) : undefined),
    onDragEnd: ({ active: a, over }) => (over ? t('food.moved', { meal: mealName(over.id) }) : t('food.dropped', { name: name(a.id) })),
    onDragCancel: () => t('food.dragCancel'),
  };

  return (
    <DndContext sensors={sensors} collisionDetection={collide} accessibility={{ announcements }}
      onDragStart={(ev) => { setActiveId(String(ev.active.id)); setRevealed(null); try { navigator.vibrate?.(12); } catch { /* no haptics */ } }}
      onDragEnd={end} onDragCancel={() => setActiveId(null)}>
      {MEALS.map((m) => {
        const items = entries.filter((e) => e.meal === m);
        return (
          <MealSection key={m} meal={m} items={items} day={day}>
            {items.map((e) => <EntryRow key={e.id} e={e} anyDragging={!!activeId} revealed={revealed === e.id} setRevealed={setRevealed} onEdit={onEdit} onRemove={remove} onStep={step} guard={guard} />)}
          </MealSection>
        );
      })}
      <DragOverlay dropAnimation={null}>{active ? <div className="entry__ghost meal__row" data-testid="drag-ghost"><RowText e={active} /></div> : null}</DragOverlay>
    </DndContext>
  );
}
