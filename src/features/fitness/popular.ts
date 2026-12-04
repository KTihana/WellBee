/** Popular gym exercises for the routine builder: four simple groups and a few ready-made starters. Ids are in src/data/fitness/exercises.json. */
export const POPULAR_GROUPS = ['legs', 'push', 'pull', 'core'] as const;
export type PopularGroup = (typeof POPULAR_GROUPS)[number];

export const POPULAR: Record<PopularGroup, readonly string[]> = {
  legs: ['barbell-back-squat', 'leg-press', 'dumbbell-romanian-deadlift', 'barbell-deadlift', 'hip-thrust', 'dumbbell-reverse-lunge', 'leg-curl', 'leg-extension', 'calf-raise'],
  push: ['barbell-bench-press', 'dumbbell-bench-press', 'barbell-overhead-press', 'dumbbell-shoulder-press', 'cable-fly', 'triceps-pushdown', 'dumbbell-lateral-raise', 'push-up'],
  pull: ['lat-pulldown', 'seated-cable-row', 'one-arm-dumbbell-row', 'face-pull', 'dumbbell-curl', 'barbell-deadlift'],
  core: ['plank', 'side-plank', 'dead-bug', 'bird-dog', 'pallof-press'],
};

export const STARTERS = ['full', 'upper', 'lower', 'push', 'pull', 'legs'] as const;
export type Starter = (typeof STARTERS)[number];
/** One tap adds all of these (with the usual sets, reps and rest). */
export const STARTER_IDS: Record<Starter, readonly string[]> = {
  full: ['barbell-back-squat', 'barbell-bench-press', 'lat-pulldown', 'dumbbell-romanian-deadlift', 'dumbbell-shoulder-press', 'plank'],
  upper: ['barbell-bench-press', 'lat-pulldown', 'dumbbell-shoulder-press', 'seated-cable-row', 'dumbbell-curl', 'triceps-pushdown'],
  lower: ['barbell-back-squat', 'dumbbell-romanian-deadlift', 'leg-press', 'leg-curl', 'calf-raise', 'plank'],
  push: ['barbell-bench-press', 'barbell-overhead-press', 'cable-fly', 'dumbbell-lateral-raise', 'triceps-pushdown'],
  pull: ['lat-pulldown', 'seated-cable-row', 'one-arm-dumbbell-row', 'face-pull', 'dumbbell-curl'],
  legs: ['leg-press', 'dumbbell-romanian-deadlift', 'dumbbell-reverse-lunge', 'leg-extension', 'leg-curl', 'calf-raise'],
};
