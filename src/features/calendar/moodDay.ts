import type { DateKey, MoodEntry } from '../../lib/db/entities.ts';
import { moodColour } from '../today/scales.ts';

export interface DayMood { mood: string; colour: string }

/**
 * One mood per day for the calendar overlay: the LATEST one logged that day (by time, then creation order), so the tint
 * shows how the day ended. Colour comes from the shared theme-aware palette (`moodColour`); the colour stored in old rows is ignored.
 */
export function latestMoodByDay(entries: MoodEntry[]): Map<DateKey, DayMood> {
  const sorted = entries.filter((e) => !e.deletedAt).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt));
  const out = new Map<DateKey, DayMood>();
  for (const e of sorted) out.set(e.date, { mood: e.mood, colour: moodColour(e.mood) });
  return out;
}


/** Time stored for a mood logged for a PAST day (the evening, when you'd look back on it). */
export const PAST_DAY_MOOD_TIME = '20:00';

/**
 * Date + time for a new mood entry, or null for a future day (never allowed).
 * Today: the current time. Past day: 20:00. If that day already has a later entry, the new one is stamped with that same
 * time so it still wins as "the latest" (ties break by creation order), whatever it was logged for.
 */
export function moodStamp(date: DateKey, today: DateKey, nowTime: string, existing: MoodEntry[]): { date: DateKey; time: string } | null {
  if (date > today) return null;
  let time = date === today ? nowTime : PAST_DAY_MOOD_TIME;
  for (const e of existing) if (!e.deletedAt && e.date === date && e.time && e.time > time) time = e.time;
  return { date, time };
}

/** The latest live mood entry of a day (the one a stress level / topic is saved on), or undefined. */
export function latestMoodEntry(entries: MoodEntry[], date: DateKey): MoodEntry | undefined {
  return entries.filter((e) => !e.deletedAt && e.date === date).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt)).at(-1);
}
