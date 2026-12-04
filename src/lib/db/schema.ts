import type { DateKey } from './entities.ts';

/** IndexedDB structure. Bump DB_VERSION only when stores/indexes change; record-shape changes use migrations.ts. */
export const DB_NAME = 'wellbee';
export const DB_VERSION = 19;

/** Plain stores (no encryption): contain only ciphertext/public parameters or non-sensitive flags. */
export const PLAIN_STORES = ['meta', 'keys'] as const;

/**
 * Encrypted record stores. `dateIndex: true` adds a plain `date` index (the day of the log entry).
 * This leaks "there is activity on day X" for that store, never the contents. Stores holding the most
 * sensitive facts (cycle, labs, dreams, DNA, photos) have NO plain index: they are loaded and filtered in memory.
 */
export const ENCRYPTED_STORES = {
  settings:            { dateIndex: false },
  profile:             { dateIndex: false },
  foodLog:             { dateIndex: true },
  waterLog:            { dateIndex: true },
  workouts:            { dateIndex: true },
  activityLog:         { dateIndex: true },
  bodyLog:             { dateIndex: true },
  sleepLog:            { dateIndex: true },
  moodLog:             { dateIndex: true },
  calmLog:             { dateIndex: true },
  calendarCompletions: { dateIndex: true },
  recipes:             { dateIndex: false },
  mealTemplates:       { dateIndex: false },
  routines:            { dateIndex: false },
  calendarItems:       { dateIndex: false },
  inventory:           { dateIndex: false },
  shoppingList:        { dateIndex: false },
  supplements:         { dateIndex: false },
  treatments:          { dateIndex: false },
  checkups:            { dateIndex: false },
  dreams:              { dateIndex: false },
  periods:             { dateIndex: false },
  cycleDays:           { dateIndex: false },
  labs:                { dateIndex: false },
  photos:              { dateIndex: false },
  dnaGenotypes:        { dateIndex: false },
  dnaProfile:          { dateIndex: false },
  blobs:               { dateIndex: false },
  products:            { dateIndex: false },
  skinShelf:           { dateIndex: false },
  skinLog:             { dateIndex: false },
  hairShelf:           { dateIndex: false },
  hairLog:             { dateIndex: false },
  teethShelf:          { dateIndex: false },
  teethLog:            { dateIndex: false },
  goals:               { dateIndex: false },
  experiments:         { dateIndex: false },
  homeReadings:        { dateIndex: false },
  ventLog:             { dateIndex: false },
  screenings:          { dateIndex: false },
  reflections:         { dateIndex: false },
  practiceLog:         { dateIndex: false },
  habitLog:            { dateIndex: false },
  healthLog:           { dateIndex: false },
  medicalHistory:      { dateIndex: false },
  visitPrep:           { dateIndex: false },
  peptideSetup:        { dateIndex: false },
  peptideLog:          { dateIndex: false },
  mindLog:             { dateIndex: false },
  changes:             { dateIndex: false },
  kv:                  { dateIndex: false },
} as const;

export type StoreName = keyof typeof ENCRYPTED_STORES;
export const STORE_NAMES = Object.keys(ENCRYPTED_STORES) as StoreName[];

/** Current record schema version per store (bump + add a migration step when an entity shape changes). */
export const SCHEMA_VERSION = 1;

/** Shape of a row in an encrypted store. Only `id`, `v`, `iv`, `ct`, `updatedAt` and (optionally) `date` are plaintext. */
export interface EncRow {
  id: string;
  v: number;            // record schema version (also bound into the AAD)
  iv: Uint8Array;
  ct: Uint8Array;
  updatedAt: string;    // plaintext: needed for sync-free "recently changed" and backup diffing
  date?: DateKey;       // only for stores with dateIndex
}
