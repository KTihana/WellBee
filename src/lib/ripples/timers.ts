export type RippleTimerKind = 'iron-tea' | 'tea-iron' | 'zinc-space' | 'calcium-space' | 'enamel-brush' | 'thyroid';

export interface RippleTimer {
  kind: RippleTimerKind;
  until: number;
  startedAt: number;
}

const KEY = 'wellbee:ripple-timers';
const EVENT = 'wellbee-ripple-timers';

function readAll(): RippleTimer[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RippleTimer[];
    const now = Date.now();
    return Array.isArray(parsed) ? parsed.filter((t) => t && t.until > now) : [];
  } catch {
    return [];
  }
}

function writeAll(list: RippleTimer[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* ignore */ }
}

export function getActiveTimers(): RippleTimer[] {
  return readAll();
}

export function startRippleTimer(kind: RippleTimerKind, minutes: number): RippleTimer {
  const now = Date.now();
  const next: RippleTimer = { kind, startedAt: now, until: now + minutes * 60_000 };
  const list = readAll().filter((t) => t.kind !== kind);
  list.push(next);
  writeAll(list);
  return next;
}

export function clearRippleTimer(kind: RippleTimerKind): void {
  writeAll(readAll().filter((t) => t.kind !== kind));
}

export function minutesLeft(t: RippleTimer, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((t.until - now) / 60_000));
}

export const RIPPLE_TIMER_EVENT = EVENT;
