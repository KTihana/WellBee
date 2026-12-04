import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Fitness preferences kept on this device: the optional weight goal line, and that the first-open routines were already made (never again, even if she deletes them). */
interface Prefs {
  weightGoalKg?: number; setWeightGoal: (kg: number | undefined) => void;
  seeded: boolean; markSeeded: () => void;
}
export const useFitPrefs = create<Prefs>()(persist((set) => ({
  setWeightGoal: (weightGoalKg) => set({ weightGoalKg }),
  seeded: false, markSeeded: () => set({ seeded: true }),
}), { name: 'wellbee-fitness' }));
