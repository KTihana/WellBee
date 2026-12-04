export type Overlay = 'mood' | 'cycle';
export interface Overlays { mood: boolean; cycle: boolean }

/** Mood and Period overlays are mutually exclusive: switching one on switches the other off; switching one off leaves the other as is. */
export function toggleOverlay(cur: Overlays, which: Overlay): Overlays {
  const on = !cur[which];
  return on ? { mood: which === 'mood', cycle: which === 'cycle' } : { ...cur, [which]: false };
}

/** Remembered state that has both on (old data) keeps Mood only. */
export function normalizeOverlays(cur: Overlays): Overlays {
  return cur.mood && cur.cycle ? { mood: true, cycle: false } : cur;
}
