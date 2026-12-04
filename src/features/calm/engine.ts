/**
 * Breathing pattern timing: pure functions of elapsed time (no timers), so the UI just asks "what phase is it at t?".
 * A session always runs whole cycles (it rounds the chosen minutes up to the next full cycle) so it never stops mid-breath.
 */
export type PatternId = 'calm' | 'box' | 'sigh';
export type PhaseKind = 'in' | 'in2' | 'hold' | 'out';
/** `from` / `to` = circle scale (0..1) at the start / end of the phase. */
export interface Phase { kind: PhaseKind; sec: number; from: number; to: number }

export const MIN_SCALE = 0.5;
export const PATTERNS: Record<PatternId, Phase[]> = {
  // 5 s in, 5 s out = 6 breaths a minute
  calm: [{ kind: 'in', sec: 5, from: MIN_SCALE, to: 1 }, { kind: 'out', sec: 5, from: 1, to: MIN_SCALE }],
  box: [
    { kind: 'in', sec: 4, from: MIN_SCALE, to: 1 }, { kind: 'hold', sec: 4, from: 1, to: 1 },
    { kind: 'out', sec: 4, from: 1, to: MIN_SCALE }, { kind: 'hold', sec: 4, from: MIN_SCALE, to: MIN_SCALE },
  ],
  // double inhale (2 s + 1 s), long exhale 6 s
  sigh: [
    { kind: 'in', sec: 2, from: MIN_SCALE, to: 0.8 }, { kind: 'in2', sec: 1, from: 0.8, to: 1 },
    { kind: 'out', sec: 6, from: 1, to: MIN_SCALE },
  ],
};
export const PATTERN_IDS: PatternId[] = ['calm', 'box', 'sigh'];
export const DURATIONS = [1, 2, 3] as const;
export type Minutes = (typeof DURATIONS)[number];

export const cycleSec = (id: PatternId) => PATTERNS[id].reduce((s, p) => s + p.sec, 0);

/** Session length in ms: the chosen minutes rounded up to whole cycles. */
export function totalMs(id: PatternId, minutes: number): number {
  const c = cycleSec(id);
  return Math.ceil((minutes * 60) / c) * c * 1000;
}

export interface PhaseState {
  index: number; phase: Phase; cycle: number;
  /** whole seconds left in this phase, counting down (5 4 3 2 1) */
  secLeft: number;
  /** 0..1 through this phase */
  progress: number;
  /** the phase just changed compared with the previous call (for vibration) */
}

export function phaseAt(id: PatternId, elapsedMs: number): PhaseState {
  const phases = PATTERNS[id];
  const cMs = cycleSec(id) * 1000;
  const e = Math.max(0, elapsedMs);
  const cycle = Math.floor(e / cMs);
  let t = e - cycle * cMs;
  for (let i = 0; i < phases.length; i++) {
    const ms = phases[i].sec * 1000;
    if (t < ms) return { index: i, phase: phases[i], cycle, secLeft: Math.ceil((ms - t) / 1000), progress: t / ms };
    t -= ms;
  }
  return { index: 0, phase: phases[0], cycle: cycle + 1, secLeft: phases[0].sec, progress: 0 };
}

export interface SessionState extends PhaseState { done: boolean; remainingMs: number }
export function sessionAt(id: PatternId, minutes: number, elapsedMs: number): SessionState {
  const total = totalMs(id, minutes);
  const done = elapsedMs >= total;
  return { ...phaseAt(id, Math.min(elapsedMs, total - 1)), done, remainingMs: Math.max(0, total - elapsedMs) };
}
