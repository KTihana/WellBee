import type { DateKey, Entity } from './entities.ts';

/** What can be logged under Habits. */
export type HabitKind = 'cannabis' | 'alcohol' | 'caffeine' | 'painkiller' | 'screens' | 'tag';
/**
 * `private` = cannabis, alcohol (and nicotine later): left out of the doctor report unless she includes them (toggle comes later).
 * `otc` = painkillers and other over-the-counter medicines: part of the doctor report's medications by default.
 * `general` = coffee, late screens, day tags.
 */
export type HabitCategory = 'private' | 'otc' | 'general';

/**
 * One thing she did, at one time (store `habitLog`). Every tap is its own record: history is never overwritten, so a day with two coffees has two rows.
 * `sub` by kind: cannabis smoke | vape | edible; caffeine coffee | tea | energy; painkiller ibuprofen | paracetamol | antihistamine | other;
 * tag travel | sick | party | exam | nightShift | other. Bedtime is not stored here: the sleep log already has it (SleepEntry.bedTime).
 */
export interface HabitEntry extends Entity {
  date: DateKey;
  /** 'HH:mm', the moment she logged it unless she changed it */
  time: string;
  kind: HabitKind;
  category: HabitCategory;
  sub?: string;
  /** cannabis: how much */
  amount?: 'little' | 'usual' | 'lot';
  /** alcohol: drinks */
  count?: number;
  /** painkiller: dose in words, e.g. "400 mg" */
  dose?: string;
}
