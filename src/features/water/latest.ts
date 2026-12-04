import type { WaterEntry } from '../../lib/db/entities.ts';

/** A day's glasses oldest to newest (by time, then creation). */
export const sortWater = (items: WaterEntry[]): WaterEntry[] => [...items].filter((e) => !e.deletedAt).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt));

/** The most recent glass of a day, or undefined. */
export const latestWater = (items: WaterEntry[]): WaterEntry | undefined => sortWater(items).at(-1);

