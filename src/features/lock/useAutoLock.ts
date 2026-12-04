import { useEffect } from 'react';
import { useLock } from './lockStore.ts';
import { useLockPrefs } from './lockPrefs.ts';

const ACTIVITY = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;

/** Locks after inactivity and when the tab is hidden, per LockPrefs. Mount once while unlocked. */
export function useAutoLock(active: boolean) {
  const { inactivityMinutes, lockOnHidden, hiddenGraceSeconds } = useLockPrefs();
  useEffect(() => {
    if (!active) return;
    const lock = () => useLock.getState().lock();
    let idle: ReturnType<typeof setTimeout> | undefined;
    let hiddenTimer: ReturnType<typeof setTimeout> | undefined;
    let hiddenAt = 0;

    const arm = () => {
      clearTimeout(idle);
      if (inactivityMinutes > 0) idle = setTimeout(lock, inactivityMinutes * 60_000);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (!lockOnHidden) return;
        hiddenAt = Date.now();
        if (hiddenGraceSeconds === 0) lock();
        else hiddenTimer = setTimeout(lock, hiddenGraceSeconds * 1000);
      } else {
        clearTimeout(hiddenTimer);
        // timers are throttled while hidden: re-check against the wall clock
        if (lockOnHidden && hiddenAt && Date.now() - hiddenAt >= hiddenGraceSeconds * 1000) lock();
        hiddenAt = 0;
        arm();
      }
    };
    arm();
    ACTIVITY.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(idle); clearTimeout(hiddenTimer);
      ACTIVITY.forEach((e) => window.removeEventListener(e, arm));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active, inactivityMinutes, lockOnHidden, hiddenGraceSeconds]);
}
