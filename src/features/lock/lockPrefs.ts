import { create } from 'zustand';

/**
 * Auto-lock preferences. Not sensitive and needed before unlock, so they live in plain localStorage.
 * (A zustand `persist` with the default JSON storage; deliberately NOT routed through the encrypted adapter.)
 */
export interface LockPrefs {
  /** minutes of no input before locking; 0 = never */
  inactivityMinutes: number;
  /** lock when the tab/app is hidden */
  lockOnHidden: boolean;
  /** how long it may stay hidden before locking (seconds); 0 = immediately */
  hiddenGraceSeconds: number;
}

const KEY = 'wellbee-lock-prefs';
export const DEFAULT_LOCK_PREFS: LockPrefs = { inactivityMinutes: 5, lockOnHidden: true, hiddenGraceSeconds: 30 };

function load(): LockPrefs {
  try { return { ...DEFAULT_LOCK_PREFS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<LockPrefs>) }; }
  catch { return DEFAULT_LOCK_PREFS; }
}

export const useLockPrefs = create<LockPrefs & { set: (p: Partial<LockPrefs>) => void }>()((set, get) => ({
  ...load(),
  set: (p) => {
    set(p);
    const { inactivityMinutes, lockOnHidden, hiddenGraceSeconds } = get();
    try { localStorage.setItem(KEY, JSON.stringify({ inactivityMinutes, lockOnHidden, hiddenGraceSeconds })); } catch { /* ignore */ }
  },
}));
