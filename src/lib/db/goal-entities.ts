import type { DateKey, Entity } from './entities.ts';

/* ---------- goals with milestones ---------- */
export type GoalKind = 'weight' | 'steps' | 'workouts' | 'sleep' | 'custom';
/** One step on the way. `value` = the number to reach (measurable goals); `label` = the words (custom goals). `doneOn` = the day it was reached (automatically) or ticked (by hand). */
export interface GoalMilestone { id: string; value?: number; label?: string; doneOn?: DateKey }
/**
 * A personal goal (store `goals`). Measurable kinds read their numbers from the logs: weight in kg, steps per day (7-day average),
 * workouts per week (last 7 days), sleep in minutes (7-night average). `start` = where she was when she set the goal.
 */
export interface UserGoal extends Entity {
  kind: GoalKind;
  /** custom goals only: her words */
  title?: string;
  start?: number;
  target?: number;
  milestones: GoalMilestone[];
}

/* ---------- personal experiments ---------- */
export type ExperimentPreset = 'noDairy' | 'magnesium' | 'noScreens' | 'earlyDinner' | 'skinProduct' | 'custom';
export type ExperimentMetric = 'sleep' | 'mood' | 'skin' | 'energy' | 'digestion';
/**
 * Store `experiments`, one record per fact so two devices never overwrite each other: `kind: 'experiment'` = the experiment itself
 * (id = its own id), `kind: 'tick'` = one "I did it today" (id `tick:<experimentId>:<date>`).
 */
export interface ExperimentRec extends Entity {
  kind: 'experiment' | 'tick';
  /** experiment */
  preset?: ExperimentPreset;
  /** custom experiments: her words */
  title?: string;
  startDate?: DateKey;
  weeks?: number;
  watch?: ExperimentMetric[];
  /** finished early by hand: the last day counts as this day */
  stoppedOn?: DateKey;
  /** tick */
  expId?: string;
  date?: DateKey;
}
