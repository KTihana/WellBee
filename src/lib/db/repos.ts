import type * as E from './entities.ts';
import type * as H from './hair-entities.ts';
import type * as T from './teeth-entities.ts';
import type * as G from './goal-entities.ts';
import type { HabitEntry } from './habit-entities.ts';
import type { HealthEntry, HistoryRecord, VisitItem } from './health-entities.ts';
import type { SetupRec, LogRec } from './peptide-entities.ts';
import type { MindRec } from './mind-entities.ts';
import type { ChangeRec } from './change-entities.ts';
import { Repo, SingletonRepo } from './repo.ts';
import './changes.ts'; // registers the dated-history hook on Repo

/** One typed repository per entity. Everything requires an unlocked session (LockedError otherwise). */
export const repos = {
  settings: new SingletonRepo<E.Settings>('settings'),
  profile: new SingletonRepo<E.Profile>('profile'),
  foodLog: new Repo<E.FoodLogEntry>('foodLog'),
  recipes: new Repo<E.Recipe>('recipes'),
  mealTemplates: new Repo<E.MealTemplate>('mealTemplates'),
  waterLog: new Repo<E.WaterEntry>('waterLog'),
  workouts: new Repo<E.Workout>('workouts'),
  activityLog: new Repo<E.ActivityDay>('activityLog'),
  bodyLog: new Repo<E.BodyEntry>('bodyLog'),
  routines: new Repo<E.Routine>('routines'),
  calendarItems: new Repo<E.CalendarItem>('calendarItems'),
  calendarCompletions: new Repo<E.CalendarCompletion>('calendarCompletions'),
  sleepLog: new Repo<E.SleepEntry>('sleepLog'),
  dreams: new Repo<E.Dream>('dreams'),
  moodLog: new Repo<E.MoodEntry>('moodLog'),
  calmLog: new Repo<E.CalmEntry>('calmLog'),
  periods: new Repo<E.Period>('periods'),
  cycleDays: new Repo<E.CycleDay>('cycleDays'),
  labs: new Repo<E.LabReport>('labs'),
  inventory: new Repo<E.InventoryItem>('inventory'),
  shoppingList: new Repo<E.ShoppingItem>('shoppingList'),
  supplements: new Repo<E.SupplementStackItem>('supplements'),
  treatments: new Repo<E.Treatment>('treatments'),
  photos: new Repo<E.Photo>('photos'),
  checkups: new Repo<E.Checkup>('checkups'),
  dnaGenotypes: new SingletonRepo<E.DnaGenotypes>('dnaGenotypes'),
  dnaProfile: new SingletonRepo<E.DnaProfileCache>('dnaProfile'),
  skinShelf: new Repo<E.SkinProduct>('skinShelf'),
  skinLog: new Repo<E.SkinLogEntry>('skinLog'),
  hairShelf: new Repo<H.HairProduct>('hairShelf'),
  hairLog: new Repo<H.HairLogEntry>('hairLog'),
  teethShelf: new Repo<T.TeethProduct>('teethShelf'),
  teethLog: new Repo<T.TeethLogEntry>('teethLog'),
  goals: new Repo<G.UserGoal>('goals'),
  experiments: new Repo<G.ExperimentRec>('experiments'),
  homeReadings: new Repo<E.HomeReading>('homeReadings'),
  ventLog: new Repo<E.VentEntry>('ventLog'),
  screenings: new Repo<E.Screening>('screenings'),
  reflections: new Repo<E.Reflection>('reflections'),
  practiceLog: new Repo<E.PracticeSession>('practiceLog'),
  habitLog: new Repo<HabitEntry>('habitLog'),
  healthLog: new Repo<HealthEntry>('healthLog'),
  medicalHistory: new Repo<HistoryRecord>('medicalHistory'),
  visitPrep: new Repo<VisitItem>('visitPrep'),
  peptideSetup: new Repo<SetupRec>('peptideSetup'),
  peptideLog: new Repo<LogRec>('peptideLog'),
  mindLog: new Repo<MindRec>('mindLog'),
  changes: new Repo<ChangeRec>('changes'),
  kv: new Repo<E.KvEntry>('kv'),
} as const;

export type Repos = typeof repos;
