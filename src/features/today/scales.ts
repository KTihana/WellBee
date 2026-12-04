/** Today check-ins: the icon scales and the time windows. Pure (the caller passes the clock) so they are easy to test. */
import type { MoodEntry, SleepEntry } from '../../lib/db/entities.ts';

/** Sleep: quality 1-5 (entity `SleepEntry.quality`). Reuses the mood ramp (1 = rough .. 5 = great): `colour` is the token. */
export const SLEEP_SCALE = [
  { value: 1, key: 'awful', colour: 'var(--mood-rough)', ink: 'var(--mood-rough-ink)' },
  { value: 2, key: 'poor', colour: 'var(--mood-low)', ink: 'var(--mood-low-ink)' },
  { value: 3, key: 'okay', colour: 'var(--mood-okay)', ink: 'var(--mood-okay-ink)' },
  { value: 4, key: 'good', colour: 'var(--mood-good)', ink: 'var(--mood-good-ink)' },
  { value: 5, key: 'great', colour: 'var(--mood-great)', ink: 'var(--mood-great-ink)' },
] as const satisfies readonly { value: NonNullable<SleepEntry['quality']>; key: string; colour: string; ink: string }[];

/** Mood palette: the ONE source for mood colours. `colour` is a CSS token (theme-aware, defined in tokens.css/themes.css), `ink` the text/icon colour on it.
 *  Use `moodColour(key)` for the Calendar overlay; it follows light/night automatically. */
export const MOOD_SCALE = [
  { key: 'great', colour: 'var(--mood-great)', ink: 'var(--mood-great-ink)' },
  { key: 'good', colour: 'var(--mood-good)', ink: 'var(--mood-good-ink)' },
  { key: 'okay', colour: 'var(--mood-okay)', ink: 'var(--mood-okay-ink)' },
  { key: 'low', colour: 'var(--mood-low)', ink: 'var(--mood-low-ink)' },
  { key: 'rough', colour: 'var(--mood-rough)', ink: 'var(--mood-rough-ink)' },
] as const satisfies readonly { key: string; colour: string; ink: string }[];

export type MoodKey = (typeof MOOD_SCALE)[number]['key'];

/** 8 expressive moods for Today / Mind / Calendar Year-in-Pixels (single row of bordered colour dots). */
export const MOOD_CHOICES = [
  { key: 'happy', colour: 'var(--mood-happy)', ink: 'var(--mood-happy-ink)' },
  { key: 'content', colour: 'var(--mood-content)', ink: 'var(--mood-content-ink)' },
  { key: 'calm', colour: 'var(--mood-calm)', ink: 'var(--mood-calm-ink)' },
  { key: 'okay', colour: 'var(--mood-okay)', ink: 'var(--mood-okay-ink)' },
  { key: 'tired', colour: 'var(--mood-tired)', ink: 'var(--mood-tired-ink)' },
  { key: 'anxious', colour: 'var(--mood-anxious)', ink: 'var(--mood-anxious-ink)' },
  { key: 'sad', colour: 'var(--mood-sad)', ink: 'var(--mood-sad-ink)' },
  { key: 'angry', colour: 'var(--mood-angry)', ink: 'var(--mood-angry-ink)' },
] as const satisfies readonly { key: string; colour: string; ink: string }[];

export type MoodChoiceKey = (typeof MOOD_CHOICES)[number]['key'];
/** Stress: 5 levels (None, Low, Some, High, Very high) on the same five faces and colours as the moods, left to right the same way. Stored as `MoodEntry.stressLevel` (see lib/stress.ts). */
export const STRESS_SCALE = MOOD_SCALE.map((m, i) => ({ value: i + 1 as 1 | 2 | 3 | 4 | 5, key: ['none', 'low', 'some', 'high', 'veryHigh'][i] as 'none' | 'low' | 'some' | 'high' | 'veryHigh', face: m.key, colour: m.colour, ink: m.ink }));

/** Moods that get the gentle "take a minute to breathe?" suggestion. */
export const LOW_MOODS: readonly string[] = ['low', 'rough', 'anxious', 'sad', 'angry'];
export const isLowMood = (mood: string) => LOW_MOODS.includes(mood);
export const moodColour = (mood: string) => MOOD_CHOICES.find((m) => m.key === mood)?.colour ?? MOOD_SCALE.find((m) => m.key === mood)?.colour ?? 'var(--mood-okay)';

/** Sleep card: from 05:00 until 11:00, plus an evening catch-up (from 18:00) if the night is still unlogged. Hidden once logged. */
export const SLEEP_WINDOW = { fromHour: 5, untilHour: 11, eveningFromHour: 18 } as const;
export function sleepDue(now: Date, sleepLoggedToday: boolean): boolean {
  if (sleepLoggedToday) return false;
  const h = now.getHours();
  return (h >= SLEEP_WINDOW.fromHour && h < SLEEP_WINDOW.untilHour) || h >= SLEEP_WINDOW.eveningFromHour;
}

/** Dev only: `?at=HH:mm` fakes the clock (screenshots). */
export function fakeClock(search: string, base: Date): Date {
  const m = /[?&]at=(\d{1,2}):(\d{2})/.exec(search);
  if (!m) return base;
  const d = new Date(base);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d;
}
