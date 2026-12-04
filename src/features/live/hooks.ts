import { useEffect, useState, useSyncExternalStore } from 'react';
import { logService, onLogChange } from '../../lib/log';
import { canGoLive } from '../../lib/live.ts';
import { restoreDrafts } from './draft.ts';

/** Current time in ms, re-read every `ms` while `active` (display only; timers use timestamps so they stay right after a pause or screen change). */
export function useNow(active: boolean, ms = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [active, ms]);
  return now;
}

/** Keep the screen awake while `active` (Screen Wake Lock API when available); released on exit; re-requested when the tab comes back. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null; let gone = false;
    const get = async () => { try { const l = await navigator.wakeLock.request('screen'); if (gone) void l.release(); else lock = l; } catch { /* denied or hidden: fine */ } };
    const vis = () => { if (document.visibilityState === 'visible' && (!lock || lock.released)) void get(); };
    void get();
    document.addEventListener('visibilitychange', vis);
    return () => { gone = true; document.removeEventListener('visibilitychange', vis); void lock?.release(); };
  }, [active]);
}

export const buzz = (pattern: number | number[] = [200, 100, 200]): void => { try { navigator.vibrate?.(pattern); } catch { /* not supported */ } };

/* Routine ids that can run live (have steps). One shared store, so every row can ask without its own query. */
let ids: ReadonlySet<string> = new Set();
let started = false;
const subs = new Set<() => void>();
async function refresh() {
  try { ids = new Set((await logService('routines').list()).filter(canGoLive).map((r) => r.id)); subs.forEach((f) => f()); } catch { /* locked: try on next change */ }
}
function subscribe(f: () => void) {
  if (!started) { started = true; void refresh(); void restoreDrafts(); onLogChange((s) => { if (s === 'routines') void refresh(); }); }
  subs.add(f); return () => { subs.delete(f); };
}
/** True when this routine has steps, so a Start button makes sense. */
export function useCanStart(routineId: string | undefined): boolean {
  const set = useSyncExternalStore(subscribe, () => ids);
  return !!routineId && set.has(routineId);
}
