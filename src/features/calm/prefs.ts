import type { CalmKind } from '../../lib/db/entities.ts';
import { PATTERN_IDS, type Minutes, type PatternId } from './engine.ts';

/** Per-device convenience: the last used option, so the next start is one tap. Never required. */
export interface CalmPrefs { kind: CalmKind; pattern: PatternId; minutes: Minutes; vibrate: boolean }
export const DEFAULT_PREFS: CalmPrefs = { kind: 'breathing', pattern: 'calm', minutes: 1, vibrate: false };
const KEY = 'wellbee-calm';

export function loadPrefs(): CalmPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<CalmPrefs>;
    return {
      kind: (['breathing', 'lookAround', 'grounding', 'bodyScan'] as const).find((k) => k === p.kind) ?? DEFAULT_PREFS.kind,
      pattern: PATTERN_IDS.find((x) => x === p.pattern) ?? DEFAULT_PREFS.pattern,
      minutes: ([1, 2, 3] as const).find((m) => m === p.minutes) ?? DEFAULT_PREFS.minutes,
      vibrate: p.vibrate === true,
    };
  } catch { return DEFAULT_PREFS; }
}
export function savePrefs(p: CalmPrefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable */ } }

const NUDGE_KEY = 'wellbee-calm-nudge';
export const loadHandledDay = (): string | null => { try { return localStorage.getItem(NUDGE_KEY); } catch { return null; } };
export const saveHandledDay = (day: string) => { try { localStorage.setItem(NUDGE_KEY, day); } catch { /* ignore */ } };
