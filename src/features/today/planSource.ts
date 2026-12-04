/**
 * Today's plan items, from the calendar module (`useItemsToday()`; `toggleOccurrenceDone` shows its own Undo toast).
 * Skipped items are not listed on Today (no guilt). Dev only: `?plan=demo` shows sample rows for screenshots.
 */
import { useState } from 'react';
import { toggleOccurrenceDone, useItemsToday } from '../calendar';
import { dayKey } from '../water/water.ts';
import { isHidden, sectionOfItemType, useHiddenSections } from '../../lib/sections.ts';
import { routineLabel } from '../fitness/names.ts';

export interface PlanItem { id: string; title: string; time?: string; done: boolean; /** calendar item type, used by the phase adjustments */ type?: string; /** set when a live session can start from it */ routineId?: string }
export interface TodayPlan { items: PlanItem[]; toggle: (id: string) => Promise<void> }

const DEMO: PlanItem[] = [
  { id: 'demo-1', title: 'Water with lemon', done: true },
  { id: 'demo-2', title: 'Incline walk, 35 min', time: '12:30', done: false, type: 'workout' },
  { id: 'demo-3', title: 'Retinol night, step 2 of 4', time: '21:00', done: false },
  { id: 'demo-4', title: 'Wind-down', time: '22:00', done: false },
];
const demoOn = () => import.meta.env.DEV && /[?&]plan=demo/.test(location.href);

const isAutoCareLog = (id: string) => id.startsWith('hairwash:') || id.startsWith('teeth:') || id.startsWith('teeth-new:');

export function useTodayPlan(forDate?: string): TodayPlan {
  const targetDay = forDate ?? dayKey();
  const occurrences = useItemsToday(targetDay);
  const hidden = useHiddenSections(); // a switched-off section's items stay in the calendar data but leave Today
  const [demo, setDemo] = useState<PlanItem[]>(() => (demoOn() ? DEMO : []));
  if (demoOn()) return { items: demo.filter((i) => !isHidden(hidden, sectionOfItemType(i.type))), toggle: async (id) => { setDemo((cur) => cur.map((i) => (i.id === id ? { ...i, done: !i.done } : i))); } };
  const items = occurrences.filter((o) => (o.status === 'pending' || o.status === 'done') && !isAutoCareLog(o.itemId) && !isHidden(hidden, sectionOfItemType(o.item.type)))
    .map((o) => ({ id: o.itemId, title: routineLabel(o.item.routineId, o.item.title), time: o.time, done: o.status === 'done', type: o.item.type, routineId: o.item.routineId }));
  return { items, toggle: (id) => toggleOccurrenceDone(id, targetDay) };
}
