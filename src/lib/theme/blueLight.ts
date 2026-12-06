/**
 * Automatic warm low-blue-light night mode: helps protect melatonin when using the app in the evening.
 * Pure time-window helper so it is trivial to test across midnight boundaries.
 */
export interface BlueLightPref {
  on: boolean;
  /** 'HH:mm' when night mode turns on (default '21:00'). */
  start: string;
  /** 'HH:mm' when night mode turns off (default '07:00'). */
  end: string;
}

export const DEFAULT_BLUE_LIGHT: BlueLightPref = { on: false, start: '21:00', end: '07:00' };

const toMin = (hhmm: string, fallback: number): number => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return fallback;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
  return h * 60 + min;
};

/** True when `blueLight.on` is enabled and `now` falls inside `[start, end)` (handles overnight ranges like 21:00 -> 07:00). */
export function isBlueLightActive(pref: BlueLightPref | undefined, now: Date = new Date()): boolean {
  if (!pref?.on) return false;
  const start = toMin(pref.start, 21 * 60);
  const end = toMin(pref.end, 7 * 60);
  if (start === end) return true; // full-time warm night mode if start === end
  const cur = now.getHours() * 60 + now.getMinutes();
  return start > end ? cur >= start || cur < end : cur >= start && cur < end;
}
