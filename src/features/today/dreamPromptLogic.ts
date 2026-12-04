import type { DateKey } from '../../lib/db/entities.ts';

const KEY = 'wellbee.dreamPrompt.dismissed';

/** Deep link to the dream diary on a night, page focused for writing (the dream of last night is dated the wake-up day, i.e. today). */
export const dreamWriteLink = (date: DateKey) => `/sleep/dreams?date=${date}&write=1`;

/** Show the card unless she said "No" today or a dream is already saved for the day. */
export function showDreamPrompt(today: DateKey, dreams: { date: string; deletedAt?: string | null }[], dismissedOn: string | null): boolean {
  return dismissedOn !== today && !dreams.some((d) => d.date === today && !d.deletedAt);
}

export const readDreamDismissed = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const writeDreamDismissed = (day: DateKey) => { try { localStorage.setItem(KEY, day); } catch { /* per-device convenience only */ } };
export const clearDreamDismissed = () => { try { localStorage.removeItem(KEY); } catch { /* per-device convenience only */ } };
