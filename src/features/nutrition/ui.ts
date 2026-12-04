import { create } from 'zustand';
import type { DateKey, MealSlot } from '../../lib/db/entities.ts';

/** Open state of the Add food sheet (Diary button, Quick add "Log food"). */
interface FoodUi { open: boolean; meal?: MealSlot; date?: DateKey; show: (o?: { meal?: MealSlot; date?: DateKey }) => void; hide: () => void }
export const useFoodUi = create<FoodUi>()((set) => ({
  open: false, meal: undefined, date: undefined,
  show: (o) => set({ open: true, meal: o?.meal, date: o?.date }),
  hide: () => set({ open: false, meal: undefined, date: undefined }),
}));
