/**
 * Entity types. The prose spec is docs/data-model.md (single source of truth); keep both in step.
 * Conventions: ids are opaque strings (see ids.ts); timestamps are ISO-8601 UTC strings;
 * calendar days are local-date strings 'YYYY-MM-DD'; times of day are 'HH:mm' local.
 */

import type { StartWhen } from '../approxDate.ts';

export type ID = string;
export type DateKey = string; // YYYY-MM-DD (local day)
export type Iso = string;     // 2026-11-08T10:15:00.000Z

/** Shared logging layer (src/lib/log): `deletedAt` = soft delete (purged after the undo window); `history` = last N previous versions (inside the encrypted record). */
export interface EntityVersion { at: Iso; data: Record<string, unknown> }
export interface Entity { id: ID; createdAt: Iso; updatedAt: Iso; deletedAt?: Iso; history?: EntityVersion[]; }

/** Per-store schema version stamped on each record, used by migrations. */
export type Stamped<T> = T & { _v?: number };

/* ---------- settings ---------- */
export type PregnancyMode = 'off' | 'trying' | 'pregnant';

export interface HouseRules {
  alcoholDrinksPerWeekMax: number;       // 7
  caffeineCutoffHoursBeforeBed: number;  // 8
  ironFoodGoalMg: number;                // 28.8 (16 x 1.8 vegetarian factor)
  bedWakeToleranceMin: number;           // 60
  proteinGPerKgOnStrengthDays: number;   // 1.2
  /** user-editable extras, keyed by rule id; each labelled "WellBee choice" in the UI */
  custom: Record<string, number | boolean | string>;
}

export interface Units {
  weight: 'kg' | 'lb';
  height: 'cm' | 'in';
  temperature: 'C' | 'F';
  volume: 'ml' | 'floz';
  energy: 'kcal' | 'kJ';
  firstDayOfWeek: 1 | 7; // ISO: 1 = Monday, 7 = Sunday
}

export interface OnlineOptIns {
  barcodeLookup: { enabled: boolean };
  // DNA and health data are never sent anywhere; there is deliberately no opt-in for that.
}

export interface Settings extends Entity {
  language: 'en' | 'hr';
  pregnancyMode: PregnancyMode;
  pregnancyModeChangedAt?: Iso;
  dueDate?: DateKey;
  houseRules: HouseRules;
  onlineOptIns: OnlineOptIns;
  units: Units;
  profile: { sex?: 'female' | 'male'; birthDate?: DateKey; heightCm?: number };
  onboardedAt?: Iso;
}

/* ---------- profile (setup) ---------- */
export type Goal = 'longevity' | 'skin' | 'strength' | 'fatLoss' | 'energy' | 'sleep' | 'cycle';
export type SkinType = 'dry' | 'normal' | 'oily' | 'combination' | 'sensitive';
export type SkinConcern = 'acne' | 'pigmentation' | 'aging' | 'redness' | 'dryness' | 'dullness';
export type Equipment = 'none' | 'dumbbells' | 'bands' | 'barbell' | 'machines' | 'kettlebell' | 'bench';

/** Singleton `profile` ('main'): answers from first-launch setup and from "ask once" prompt cards. Every field is optional. */
export interface Profile extends Entity {
  goals: Goal[];
  heightCm?: number;
  weightKg?: number;
  birthDate?: DateKey;
  ageYears?: number;
  bedTime: string;       // 'HH:mm', default 23:00 (smart default until asked)
  wakeTime: string;      // default 07:00
  skinType?: SkinType;
  skinConcerns: SkinConcern[];
  trainingPlace?: 'home' | 'gym';
  /** Fitness plan answers (asked once, see src/features/fitness): strength days a week and minutes a session */
  trainingDays?: number;
  sessionMinutes?: number;
  equipment: Equipment[];
  lastPeriodStart?: DateKey;
  cycleLengthDays?: number;
  cycleUnknown?: boolean;
  /** How she eats; default 'vegetarian'. The old fixed 'lacto-ovo' reads as vegetarian unless `dietChosen` (see src/lib/diet.ts). */
  diet: 'vegetarian' | 'lacto-ovo' | 'lacto' | 'ovo' | 'vegan' | 'pescatarian' | 'omnivore';
  /** true once she picked a diet in the picker (an explicit 'lacto-ovo' then stays lacto-ovo) */
  dietChosen?: boolean;
  allergies: string[];
  dislikes: string[];
  /** the salt at home is not iodised ("Suggested for you" then suggests iodine); absent = unknown */
  saltNotIodised?: boolean;
  /** she picked "Not sure" for the salt: counts as iodised (most salt in Croatia is) */
  saltUnsure?: boolean;
  pregnancyMode: PregnancyMode; // default 'off'; mirrored into the settings store
  /** Prompt cards already answered or dismissed (see askOnce). */
  asked: Record<string, 'answered' | 'dismissed'>;
  setupDoneAt?: Iso;     // finished or "set up later"
}

/* ---------- nutrition ---------- */
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type NutrientMap = Record<string, number>; // key = nutrient id from the food DB, value per unit shown

/** Per-entry nutrient snapshot (absolute amounts for the logged grams, keys = food DB `NutrientKey`; `null` or missing = unknown, never 0). */
export type FoodNutrients = Record<string, number | null>;
export type FoodLogSource = 'manual' | 'barcode' | 'favourite' | 'repeat' | 'voice' | 'photo' | 'eating-out';
export type EatOutSize = 'S' | 'M' | 'L';
/** Rough "ate out" log (no foodRef): ranges are [min, max], `kcal` on the entry is the midpoint. Always an estimate. */
export interface EatingOut { size: EatOutSize; kcal: [number, number]; protein: [number, number]; carbs: [number, number]; fat: [number, number] }

/** docs/data-model.md section 12. Store `foodLog` (plain `date` index, rest encrypted). */
export interface FoodLogEntry extends Entity {
  date: DateKey;
  time?: string;
  meal: MealSlot;
  foodRef?: { kind: 'food' | 'recipe'; id: string } | { kind: 'custom' };
  /** Display name snapshot in the language it was logged. */
  name: string;
  grams: number;
  /** Logged by count: `grams` stays the source of truth, `pieces` is what she typed (older entries have neither). */
  unit?: 'piece';
  pieces?: number;
  servings?: number;
  portionLabel?: string;
  nutrients: FoodNutrients;
  kcal: number;
  source: FoodLogSource;
  eatingOut?: EatingOut;
  /** "Just calories": only an energy number (and optionally macros) was typed, no food from the database. Additive; older entries have none. */
  quick?: boolean;
  note?: string;
}

export interface Recipe extends Entity {
  name: string;
  servings: number;
  ingredients: { name: string; foodRef?: string; /** price-foods id when the food has one (matches the Inventory) */ priceId?: string; grams: number; inventoryItemId?: ID }[];
  steps: string[];
  tags: string[];
  nutrientsPerServing: NutrientMap;
  kcalPerServing: number;
  photoId?: ID;
  favourite: boolean;
}

export interface MealTemplate extends Entity {
  name: string;
  meal: MealSlot;
  items: { name: string; foodRef?: string; recipeId?: ID; grams?: number; servings?: number }[];
}

export interface WaterEntry extends Entity { date: DateKey; time?: string; ml: number; kind?: 'water' | 'tea' | 'other'; }

/* ---------- movement, routines, calendar ---------- */
export interface WorkoutExerciseSet { reps?: number; weightKg?: number; seconds?: number; distanceM?: number; elevationM?: number; kcal?: number; avgHr?: number; maxHr?: number; mets?: number; done: boolean; }
export interface Workout extends Entity {
  date: DateKey;
  startTime?: string;
  durationMin: number;
  kind: 'strength' | 'cardio' | 'walk' | 'mobility' | 'yoga' | 'other';
  title: string;
  routineId?: ID;
  exercises: { name: string; exerciseRef?: string; /** rest after each set, seconds */ restSec?: number; sets: WorkoutExerciseSet[] }[];
  /** live session (src/features/live): the calendar item it was started from and when it ran (ISO) */
  itemId?: ID;
  startedAt?: Iso;
  endedAt?: Iso;
  perceivedEffort?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  kcalBurned?: number;
  note?: string;
}

/** Where a fitness number came from. Health Connect (APK, later) writes with 'healthConnect'; the UI is the same. */
export type FitnessSource = 'manual' | 'healthConnect';
/** One record per day: steps (`zone2Min` is an old field, still readable, no longer used). */
export interface ActivityDay extends Entity { date: DateKey; steps?: number; zone2Min?: number; source: FitnessSource; }
/**
 * A reading she took at home with her own device. One record per measurement: `kind: 'bp'` = systolic / diastolic (mmHg) and an optional pulse (bpm);
 * `kind: 'glucose'` = blood sugar in mmol/L (always stored in mmol/L) with when it was taken. `time` is "HH:MM" local.
 */
export type GlucoseContext = 'fasting' | 'before' | 'after' | 'random';
export interface HomeReading extends Entity { date: DateKey; time: string; kind: 'bp' | 'glucose' | 'pulse' | 'temp'; sys?: number; dia?: number; pulse?: number; mmol?: number; context?: GlucoseContext; /** one plain number for pulse (bpm), temp (°C) */ value?: number; /** pulse only: measured at rest in the morning */ resting?: boolean; }
/** One record per day: weight (kg) and optional tape measurements (cm). */
export interface BodyEntry extends Entity { date: DateKey; weightKg?: number; waistCm?: number; hipsCm?: number; chestCm?: number; armCm?: number; thighCm?: number; bodyFatPct?: number; source: FitnessSource; }

export type RoutineKind = 'workout' | 'skincare' | 'supplement' | 'custom';
/** Default repeat of a routine (no start date: that is chosen when it is put on the calendar). Weekdays are ISO 1..7. */
export type RoutineRepeat = { kind: 'none' } | { kind: 'weekdays'; days: number[] } | { kind: 'everyNDays'; interval: number };
/**
 * A step is plain text (`title` only), an exercise (`sets` / `reps` / `weightKg` / `restSec`) or a timed step (`durationSec`).
 * Old steps stay valid: `normalizeStep` in src/lib/live.ts reads them (e.g. `durationMin` becomes `durationSec`).
 */
export interface RoutineStep { id: ID; title: string; detail?: string; durationMin?: number; durationSec?: number; distanceM?: number; elevationM?: number; kcal?: number; productInventoryId?: ID; exerciseRef?: string; sets?: number; reps?: number; weightKg?: number; restSec?: number; }
/** A reusable template. It can exist without being on the calendar; a CalendarItem with `routineId` is its schedule. */
export interface Routine extends Entity {
  kind: RoutineKind;
  name: string;
  /** simple ordered list (only `title` is used by the UI for now) */
  steps: RoutineStep[];
  /** 'HH:mm'; absent = all day */
  defaultTime?: string;
  defaultDurationMin?: number;
  defaultRepeat?: RoutineRepeat;
  /** reminder default copied to the calendar item: minutes before the time (0 = at time); absent = no reminder */
  defaultRemindMin?: ReminderOffset;
  /** skincare: which part of the day */
  period?: 'am' | 'pm' | 'any';
  note?: string;
  /** extension point: who proposed it ('wellbee' for later suggestions). Absent = the user made it. */
  source?: 'user' | 'wellbee';
  /** a recommended ('wellbee') routine the user changed: it then stays in the main list even when not scheduled */
  edited?: boolean;
}

/** Reminder lead time in minutes: 0 = at the time, 10 / 30 = before. */
export type ReminderOffset = 0 | 10 | 30;

/** Recurrence rule (expanded by src/lib/recurrence.ts). Weekdays are ISO: 1 = Mon ... 7 = Sun. */
export type RecurrenceRule =
  | { kind: 'once'; startDate: DateKey }
  | { kind: 'perWeek'; startDate: DateKey; count: number; endDate?: DateKey; exceptions?: DateKey[] }
  | { kind: 'weekdays'; startDate: DateKey; days: number[]; endDate?: DateKey; exceptions?: DateKey[] }
  | { kind: 'everyNDays'; startDate: DateKey; interval: number; endDate?: DateKey; exceptions?: DateKey[] }
  /** same day of the month as startDate; a short month clamps to its last day (31st -> 30th / 28th) */
  | { kind: 'monthly'; startDate: DateKey; endDate?: DateKey; exceptions?: DateKey[] };

export type CompletionStatus = 'pending' | 'done' | 'skipped' | 'moved';

export type CalendarItemType = 'workout' | 'skincare' | 'haircare' | 'supplement' | 'checkup' | 'custom';

export interface CalendarItem extends Entity {
  title: string;
  type: CalendarItemType;
  routineId?: ID;
  checkupId?: ID;
  /** 'HH:mm' local; absent = all-day */
  time?: string;
  durationMin?: number;
  /** optional reminder: minutes before `time` (0 = at the time). Absent = off. Only meaningful with a time; a per-day move / time override shifts it. */
  remindMin?: ReminderOffset;
  recurrence: RecurrenceRule;
  /** never remove the item; just stop generating occurrences */
  archived?: boolean;
  note?: string;
  /** status of one-off items; recurring items use CalendarCompletion rows */
  status?: CompletionStatus;
  /** set on a done item made from a Mind practice session (meditation, cold shower); it goes when the session is removed */
  sessionId?: ID;
}

/** One row per (item, occurrence date) that is not 'pending'. Absent row = pending. */
export interface CalendarCompletion extends Entity {
  itemId: ID;
  date: DateKey;
  status: Exclude<CompletionStatus, 'pending'>;
  /** 'moved' = this one day is rescheduled: it shows on `movedTo` (may equal `date` for a same-day change). Leaves the series and its end date alone. */
  movedTo?: DateKey;
  /** state of a moved / overridden occurrence (the row's own `status` is 'moved'); absent = pending */
  movedStatus?: 'done' | 'skipped';
  /** "Only this day" changes: replaces the item's title / time / duration / note for this one occurrence */
  override?: Partial<Pick<CalendarItem, 'title' | 'time' | 'durationMin' | 'note'>>;
  completedAt?: Iso;
  linkedLogId?: ID; // e.g. the Workout created from it
  /** supplement ticks: how many pack units the tick took off the counted stock (absent = 1, as older ticks did) */
  amount?: number;
}

/* ---------- sleep, mood, cycle ---------- */
export interface SleepEntry extends Entity {
  date: DateKey; // the morning you woke up
  bedTime?: string; // 'HH:mm' (may be previous evening)
  wakeTime?: string;
  durationMin?: number;
  quality?: 1 | 2 | 3 | 4 | 5;
  awakenings?: number;
  caffeineLastTime?: string;
  alcoholDrinks?: number;
  note?: string;
  /** absent = the night's sleep; 'nap' = a daytime nap (bedTime = start, durationMin = length), counted apart from the night */
  kind?: 'night' | 'nap';
  /** "Rested?" yes / no (absent = not answered) */
  rested?: boolean;
  /** night disturbances: heat, noise, bathroom, flushes, cramps, screens, alcohol, other (src/lib/sleep.ts DISTURBANCES) */
  disturbances?: string[];
}

export interface Dream extends Entity {
  date: DateKey;
  title?: string;
  text: string;
  lucid: boolean;
  mood?: string;
  tags: string[];
  /** how vivid it was, 1 (faint) to 5 (very vivid); optional, behind More */
  vividness?: 1 | 2 | 3 | 4 | 5;
  /** retired: a nightmare is now a #nightmare tag (moved by nightmareToTag) */
  nightmare?: boolean;
  /** a stamp on the page next to lucid; older dreams simply do not have it */
  vivid?: boolean;
  /** user's own reflection / interpretation of the dream */
  reflection?: string;
}

/** One finished calm moment (Breathe / look around / grounding / body scan). Encrypted like every log; `date` is the only plain field. */
export type CalmKind = 'breathing' | 'lookAround' | 'grounding' | 'bodyScan';
export interface CalmEntry extends Entity {
  date: DateKey;
  time?: string;
  kind: CalmKind;
  /** breathing only: 'calm' | 'box' | 'sigh' */
  pattern?: string;
  durationSec: number;
  /** grounding only: optional tiny notes, one per step (5 see ... 1 taste) */
  notes?: string[];
  /** the optional "Feel better?" answer at the end (one tap); absent = not answered */
  helped?: boolean;
}

export interface MoodEntry extends Entity {
  date: DateKey;
  time?: string;
  mood: string;          // key from the mood palette (e.g. 'calm', 'anxious')
  colour: string;        // '#rrggbb', chosen per mood in settings; snapshotted so history keeps its colour
  intensity?: 1 | 2 | 3 | 4 | 5;
  energy?: 1 | 2 | 3 | 4 | 5;
  /** LEGACY 4-level stress (1 calm, 2 a bit tense, 3 stressed, 4 very stressed). Read through lib/stress.ts stressOf; new entries use stressLevel. */
  stress?: 1 | 2 | 3 | 4;
  /** optional stress level 1 None, 2 Low, 3 Some, 4 High, 5 Very high (absent = not answered) */
  stressLevel?: 1 | 2 | 3 | 4 | 5;
  /** legacy topics, no longer shown or used (stored data left as is) */
  tags: string[];
  note?: string;
}

/** A private journal entry (Mind > Today / Journal). Encrypted on the device like everything else; never in the doctor report unless she opts in. */
export interface VentEntry extends Entity { date: DateKey; time: string; title?: string; text: string; /** 'vent' = saved from "What's on your mind?" (kept apart from Journal pages). */ kind?: 'vent' | 'journal'; /** optional mood key, same palette as MoodEntry.mood */ mood?: string; }
/** The personal weekly reflection (Mind > Today / Check-in): six statements answered 0 (strongly disagree) to 4 (strongly agree), kept as given. Personal; NEVER shown as a score or number (only as a few neutral words), not validated, not clinical. One record per time she does it; nothing is overwritten. */
export interface Reflection extends Entity { date: DateKey; answers: number[]; }
/** One meditation or cold shower session (Mind > Meditate / Cold shower): the REAL time practised, per session, never overwritten. `type` is a free key (breath, bodyScan, metta ... or shower, plunge, swim). */
export interface PracticeSession extends Entity { kind: 'meditation' | 'cold'; date: DateKey; time?: string; seconds: number; plannedSec?: number; type?: string; source: 'timer' | 'manual'; }
/** One optional PHQ-2 + GAD-2 screening ("For my doctor"). Items are 0-3 each; totals 0-6. A new one is a new record: history is never overwritten. */
export interface Screening extends Entity { date: DateKey; phq2: [number, number]; gad2: [number, number]; phqScore: number; gadScore: number; }

export interface Period extends Entity { start: DateKey; end?: DateKey; flow?: 'light' | 'medium' | 'heavy'; note?: string; }

export interface CycleDay extends Entity {
  date: DateKey;
  /** 0 spotting, 1 light, 2 medium, 3 heavy, 4 very heavy (older entries; shown as heavy). Absent = not answered (or `flowNone`). */
  flow?: 0 | 1 | 2 | 3 | 4;
  /** answered "no flow" today (so the daily question is done; flow stays absent) */
  flowNone?: true;
  /** colour of the flow that day (only with flow above none) */
  flowColour?: 'pink' | 'bright' | 'dark' | 'brown' | 'grey';
  /** cramps 0 none, 1 mild, 2 moderate, 3 strong, 4 severe; absent = not answered (older entries that ticked the "cramps" symptom read as moderate) */
  cramps?: 0 | 1 | 2 | 3 | 4;
  symptoms: string[]; // keys: src/features/cycle/symptoms.ts
  discharge?: 'none' | 'dry' | 'sticky' | 'creamy' | 'watery' | 'eggwhite';
  basalTempC?: number;
  ovulationTest?: 'neg' | 'pos';
  pregnancyTest?: 'neg' | 'pos';
  sexualActivity?: boolean;
  note?: string;
}

/* ---------- labs ---------- */
export interface LabReport extends Entity {
  date: DateKey;
  lab?: string;
  fasting?: boolean;
  results: { analyte: string; value: number; unit: string; refLow?: number; refHigh?: number; flag?: 'low' | 'high' | 'normal' }[];
  attachmentPhotoIds: ID[];
  note?: string;
}

/* ---------- inventory & shopping ---------- */
export type InventoryKind = 'food' | 'supplement' | 'skincare' | 'tea';
export type TeaType = 'green' | 'black' | 'oolong' | 'white' | 'puerh' | 'matcha' | 'herbal' | 'rooibos';
export type TeaForm = 'loose' | 'bags' | 'powder' | 'cake';
export type TeaCaffeine = 'none' | 'low' | 'medium' | 'high';
export interface TeaMeta {
  teaType: TeaType;
  form: TeaForm;
  caffeine: TeaCaffeine;
  caffeineMg?: number;
  tempC?: number;
  steepSec?: number;
  infusions?: number;
  origin?: string;
  tastingNotes?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  favorite?: boolean;
  cupMl?: number;
  perCupG?: number;
}
export interface StorePrice { store: string; price: number; currency: 'EUR'; perQuantity: number; unit: string; seenOn: DateKey; }
export interface InventoryItem extends Entity {
  kind: InventoryKind;
  name: string;
  brand?: string;
  barcode?: string;
  quantity: number;
  unit: string;            // g, ml, pcs, capsules
  minQuantity?: number;    // low-stock threshold
  location?: string;
  expiry?: DateKey;
  openedOn?: DateKey;
  paoMonths?: number;      // skincare: period after opening
  prices: StorePrice[];
  foodRef?: string;
  ingredients?: string[];  // skincare INCI list
  supplementId?: ID;
  /** Food items: id in price-foods.json (shelf life, cheapest store). `location` is fridge | freezer | pantry. */
  priceId?: string;
  addedOn?: DateKey;
  note?: string;
  /** Supplement stock: pills per pack (the last pack size, for the one-tap refill) */
  packSize?: number;
  /** Supplement stock: the day it was put on the shopping list while running low (cleared when the count is back up); keeps it to one entry per low spell */
  listedOn?: DateKey;
  /** Supplement stock: the day it was ticked off the shopping list; the stack row then offers "+pack size" */
  boughtOn?: DateKey;
  /** Tea inventory metadata (when kind === 'tea'). Keeps teas separate from regular food pantry. */
  tea?: TeaMeta;
}

/** What we know about a skincare or haircare product: brand, type, barcode, ingredient list (INCI order), where the list came from, and an optional link. */
export interface ProductInfo {
  brand?: string;
  /** SkinProductType or HairProductType */
  type?: string;
  barcode?: string;
  ingredients?: string[];
  /** page the ingredient list was copied from ('' = read from a photo on this device) */
  ingredientsUrl?: string;
  link?: string;
  /** where she keeps it: the shelf (default) or the fridge */
  storage?: 'shelf' | 'fridge';
  /** a size she wants to find again (Teeth: the interdental brush size in mm) */
  size?: string;
  /** sun protection factor, when the product has one (sunscreen, moisturiser, foundation, lip balm); `spfPlus` = labelled "50+". See src/lib/skin/spf.ts */
  spf?: number;
  spfPlus?: boolean;
  /** How the label says to use it ("2 times a week", "daily, on the scalp"; "leave 3 min"). Optional, editable under More. */
  directions?: string;
  /** Recommended frequency in times per week (e.g. 2 for "2 times a week"). Used to auto-space the product after each use. */
  timesPerWeek?: number;
  /** UVA mark: 'UVA' (circle / broad spectrum) or 'PA+' .. 'PA++++' */
  uva?: string;
}

export interface ShoppingItem extends Entity {
  name: string;
  quantity?: number;
  unit?: string;
  store?: string;
  inventoryItemId?: ID;
  priceId?: string;
  /** Optional short note, e.g. which pack */
  note?: string;
  /** 'supplement' = belongs to the Supplements shopping list (Nutrition > Supplements), 'skin' / 'hair' / 'teeth' = care Products, 'tea' = Tea wishlist/restock (Nutrition > Teas); absent = the food list */
  kind?: 'supplement' | 'skin' | 'hair' | 'teeth' | 'tea';
  /** skin / hair entries: the product she wants, with the ingredients we found for it (shown on the product view) */
  product?: ProductInfo;
  checked: boolean;
  source?: 'manual' | 'low-stock' | 'meal-plan' | 'recipe' | 'suggested';
}

/* ---------- supplements, treatments, photos, check-ups ---------- */
export interface SupplementStackItem extends Entity {
  name: string;
  form?: string;
  dose: number;
  doseUnit: string;
  schedule: RecurrenceRule;
  timesOfDay: ('morning' | 'noon' | 'evening' | 'bed')[];
  withFood?: boolean;
  inventoryItemId?: ID;
  reason?: string;
  basis?: 'dna' | 'lab' | 'doctor' | 'self';
  startedOn?: DateKey;
  /** the start as she remembers it (approximate); `startedOn` then holds its approximate day */
  startWhen?: StartWhen;
  stoppedOn?: DateKey;
  pregnancySafe?: boolean | null;
  /** She added it (one tap on a recommendation). Pre-filled guide items from older versions have none of this and stay hidden until she adds them. */
  ownedOn?: DateKey;
  /** the day it ran out (Potrošeno): it leaves the shelf, routine and Today from then on; kept for history and the report. Cleared when bought again. */
  ranOutAt?: DateKey;
  /** Shelf product facts (all optional and additive; older records have none). */
  brand?: string;
  /** Records that are ONE shelf product (a twice-a-day supplement is a morning and an evening record) share this key; absent = grouped by name on read. */
  groupKey?: string;
  /** what is in one serving (per tick), with the amounts on the label */
  actives?: { name: string; amount: number; unit: string }[];
  /** months it keeps once opened (PAO) and the printed best-before day */
  paoMonths?: number;
  bestBefore?: DateKey;
  note?: string;
  barcode?: string;
  /** a powder: grams in one scoop ("1 scoop = 5 g"); the dose itself stays in grams */
  scoopG?: number;
  /** optional nutrition per 100 g / 100 ml so calorie-bearing supplements (e.g. wheat germ, protein) log to Nutrition Diary */
  kcalPer100?: number;
  proteinPer100?: number;
  carbsPer100?: number;
  fatPer100?: number;
}

export interface Treatment extends Entity {
  name: string;
  kind: 'medication' | 'procedure' | 'therapy' | 'other';
  prescriber?: string;
  dose?: string;
  schedule?: RecurrenceRule;
  startedOn?: DateKey;
  startWhen?: StartWhen;
  endedOn?: DateKey;
  note?: string;
}

export interface Photo extends Entity {
  date: DateKey;
  kind: 'skin' | 'progress' | 'hair' | 'lab' | 'food' | 'vision' | 'memories' | 'bucket' | 'other';
  blobId: ID;            // row in the `blobs` store (encrypted bytes)
  mime: string;
  width?: number;
  height?: number;
  tags: string[];        // routine, cycle phase, light, angle...
  note?: string;
  details?: string;
  completedDate?: DateKey;
  order?: number;
  boardX?: number;
  boardY?: number;
  boardW?: number;
  boardH?: number;
  boardRot?: number;
  boardId?: string;
  itemKind?: 'photo' | 'note' | 'quote' | 'date' | 'label' | 'accent';
  pin?: string;
  tape?: string;
  frame?: 'none' | 'white' | 'polaroid' | 'shadow';
  frameThickness?: 'thin' | 'medium' | 'thick';
  shape?: 'rect' | 'rounded' | 'arch' | 'circle';
  filter?: 'none' | 'warm' | 'bw' | 'fade';
  font?: 'hand' | 'serif' | 'sans' | 'mono';
  bgColor?: string;
  textSize?: 'sm' | 'md' | 'lg';
  textAlign?: 'left' | 'center' | 'right';
  accentGlyph?: 'sparkle' | 'star' | 'heart' | 'sun' | 'moon' | 'arrow';
  quoteAuthor?: string;
  achieved?: boolean;
  opacity?: number;
  flipX?: boolean;
  locked?: boolean;
  imgX?: number;
  imgY?: number;
  imgZoom?: number;
  cropRatio?: 'free' | '1:1' | '4:5' | '3:4' | '16:9';
}

export interface Checkup extends Entity {
  title: string;
  specialty?: string;
  provider?: string;
  lastDate?: DateKey;
  nextDue?: DateKey;
  everyMonths?: number;
  result?: string;
  note?: string;
}

/* ---------- DNA ---------- */
export interface DnaGenotypes extends Entity {
  /** 'main' */
  packing: 'wb-genotypes-v1';
  snpCount: number;
  source: 'builtin-package' | 'import';
  packageBuiltAt?: Iso;
  /** In-app import only: file format and chip for the summary (labels, never genotypes). */
  format?: string;
  chip?: string;
  importedAt?: Iso;
  /** Packed bytes (4 B rsID key + 1 B genotype per SNP, see src/lib/dna/packed.ts); stored in `blobs`, referenced here. */
  blobId: ID;
}

export interface DnaProfileCache extends Entity {
  /** 'main'. Derived data; safe to delete and recompute. */
  engineVersion: string;
  markerDbVersion: string;
  computedAt: Iso;
  profile: unknown; // DnaProfile (src/lib/dna/types.ts); kept `unknown` here so lib/db does not depend on lib/dna
}

/* ---------- misc ---------- */
export interface KvEntry extends Entity { value: string; }
export interface BlobRef extends Entity { mime: string; size: number; }

/* ---------- skincare ---------- */
export type SkinProductType = 'cleanser' | 'moisturiser' | 'spf' | 'retinoid' | 'aha' | 'scrub' | 'azelaic' | 'vitc' | 'niacinamide' | 'toner' | 'oil' | 'makeup' | 'mask' | 'other';
/** One product on the Skincare shelf (store `skinShelf`). `use` and `paoMonths` default from the type; `openedOn` + `paoMonths` give the expiry. */
export interface SkinProduct extends Entity {
  name: string;
  type: SkinProductType;
  barcode?: string;
  /** brand, ingredient list and its source (from the catalog, a barcode lookup or a photo) */
  info?: ProductInfo;
  /** morning, evening or both (absent = the type's default) */
  use?: 'am' | 'pm' | 'both';
  openedOn?: DateKey;
  /** when she started using it, as she remembers it (an exact day stays in `openedOn`); see src/lib/approxDate.ts */
  startWhen?: StartWhen;
  /** period after opening, in months (absent = the type's default) */
  paoMonths?: number;
  /** day a 3-day patch test started (then a gradual build-up); absent = none */
  patchOn?: DateKey;
  /** a product she keeps buying (her holy-grail list) */
  holyGrail?: boolean;
  /** beyond the face: body lotion, lip balm or hand cream. Add-ons are appended to the guided routine and never take part in the face plan. */
  area?: SkinArea;
  /** single-use masks (sheet masks, sachets): how many are left. Absent = not counted. Only the Masks tab reads and changes it. */
  packLeft?: number;
  /** a mask that is used up in one go (a sheet mask or sachet): "Used" counts one off and the last one leaves the shelf. false = a tube or jar: "Used" only logs it. Absent = decided by the name or by a count (see `isSingleUse`). */
  singleUse?: boolean;
  /** the day it ran out (Potrošeno): it leaves the shelf, routine and Today from then on; kept for history and the report. Cleared when bought again. */
  ranOutAt?: DateKey;
}
export type SkinArea = 'body' | 'lips' | 'hands';
export type SkinTreatmentKind = 'facial' | 'peel' | 'microneedling' | 'laser' | 'other';
/** Night letters of the weekly skin-cycling plan: R retinol, A azelaic, G glycolic, C recovery. */
export type SkinNight = 'R' | 'A' | 'G' | 'C';
/** The shared check-in faces (same words as the mood check-in). Older records hold the old skin words; `normalFeel` maps them to a face. */
export type SkinFeel = 'great' | 'good' | 'okay' | 'low' | 'rough' | 'clear' | 'dry' | 'breakout' | 'irritated';
/**
 * Small per-day facts of Skincare (store `skinLog`), one record per fact so two devices never overwrite each other:
 * `swap:<date>` = the night she moved to that day (the plan itself is computed, never stored), `check:<date>` = the skin check-in,
 * `routine:am` / `routine:pm` = her edited routine (ids in order + removed ids), `skip:<date>` = products skipped that day,
 * `treatment:<id>` = a treatment, `steps:<date>:<am|pm>` = the steps ticked that day, `extra:<id>` = an extra routine she added (a weekly mask, body care).
 * Routine ticks are not here: they are calendar completions of the items `skin-am` / `skin-pm` (one source of truth with the Calendar and Today).
 */
export interface SkinLogEntry extends Entity {
  kind: 'swap' | 'check' | 'routine' | 'skip' | 'treatment' | 'steps' | 'extra' | 'massage' | 'day' | 'mask' | 'level';
  /** level: the skin tolerance level (absent record = standard) */
  level?: 'gentle' | 'standard' | 'experienced';
  date?: DateKey;
  night?: SkinNight;
  feel?: SkinFeel;
  /** routine:<am|pm>: her edited routine, product ids in order, and the ids she took out (never put back automatically) */
  when?: 'am' | 'pm';
  ids?: string[];
  removed?: string[];
  /** routine:<am|pm>: product id -> ISO weekdays (1 = Monday) it happens on; absent = automatic / every day */
  days?: Record<string, number[]>;
  /** steps:<date>:<when>: ids of the steps ticked (product id, or the step key for a plain step; `x:<extra id>` for an extra routine) */
  stepsDone?: string[];
  /** steps:<date>:<when>: ids of the steps she skipped that day. Finishing the routine never ticks them; ticking one takes the skip back */
  stepsSkipped?: string[];
  /** steps:<date>:<when>: the names of the steps as they were that day, and the night of the plan (history keeps what was done even if the shelf changes) */
  labels?: Record<string, string>;
  /** massage: minutes of a finished guided massage on `date` */
  minutes?: number;
  /** extra:<id>: its name, the ISO weekdays it happens on, the part of the day (`when`) and the shelf products it uses (`ids`) */
  name?: string;
  weekdays?: number[];
  /** day:<date>: edits to just that day, never the base routine: shelf products added for that day and her order for that day (a step skipped that day is `skip:<date>`, a swapped night `swap:<date>`) */
  dayAdd?: { am?: string[]; pm?: string[] };
  dayOrder?: { am?: string[]; pm?: string[] };
  /** mask:<id>: a face mask used on `date` (a treat, never part of the routine): the shelf product and whether one from its pack count was taken off (Undo puts it back) */
  maskId?: string;
  maskCounted?: boolean;
  /** skip:<date>: product ids she skipped just that day */
  skipped?: string[];
  /** treatment:<id>: a facial, peel, microneedling or laser on `date` (actives pause for its downtime; the next one is suggested) */
  treatment?: SkinTreatmentKind;
  note?: string;
  /** treatment:<id> (microneedling): needle depth in mm, needle/cartridge type, product used, spots treated, where it was done, and her own gap to the next session in weeks */
  depth?: number;
  needle?: string;
  product?: string;
  spots?: string[];
  setting?: 'home' | 'clinic';
  weeks?: number;
  /** treatment:<id> (microneedling): redness after the session by days since it ("0", "1", "2") */
  redness?: Record<string, 'none' | 'mild' | 'red' | 'veryRed'>;
}
