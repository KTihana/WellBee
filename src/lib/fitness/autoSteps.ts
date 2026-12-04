import { logService } from '../log';
import type { ActivityDay, DateKey } from '../db/entities.ts';

interface NativeStepBridge {
  getStepPermission?: () => string;
  requestStepPermission?: () => void;
  getTodaySteps?: () => number;
}

export type StepPermStatus = 'granted' | 'default' | 'denied' | 'unavailable';

function bridge(): NativeStepBridge | null {
  if (typeof window === 'undefined') return null;
  const b = (window as unknown as { WellBeeNative?: NativeStepBridge }).WellBeeNative;
  return b && typeof b.getStepPermission === 'function' ? b : null;
}

function todayKey(d = new Date()): DateKey {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getStepPermissionStatus(): StepPermStatus {
  const b = bridge();
  if (!b?.getStepPermission) return 'unavailable';
  const s = b.getStepPermission();
  if (s === 'granted' || s === 'default') return s;
  return 'unavailable';
}

export function requestAutoStepPermission(): Promise<StepPermStatus> {
  const b = bridge();
  if (!b?.requestStepPermission) return Promise.resolve('unavailable');
  return new Promise((resolve) => {
    const w = window as unknown as { __wellbeeStepPermResult?: (res: string) => void };
    w.__wellbeeStepPermResult = (res: string) => {
      delete w.__wellbeeStepPermResult;
      const status: StepPermStatus = res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'unavailable';
      if (status === 'granted') {
        const cur = b.getTodaySteps?.() ?? 0;
        if (cur > 0) void syncAutoSteps(cur);
      }
      resolve(status);
    };
    b.requestStepPermission!();
  });
}

let syncing = false;

/** Silently update today's activityLog with phone-counted steps whenever the sensor count is higher than what is logged. */
export async function syncAutoSteps(sensorSteps: number): Promise<void> {
  const n = Math.max(0, Math.round(sensorSteps));
  if (n <= 0 || syncing) return;
  syncing = true;
  try {
    const today = todayKey();
    const svc = logService('activityLog');
    const cur = (await svc.list(today))[0] as ActivityDay | undefined;
    if ((cur?.steps ?? 0) >= n) return;
    if (cur) await svc.update(cur.id, { steps: n });
    else await svc.create({ date: today, steps: n, source: 'manual' });
  } catch {
    /* DB may still be locked on cold boot; next sensor tick or resume will sync */
  } finally {
    syncing = false;
  }
}

let initialized = false;

/** Wire the native Android hardware step counter callback and sync on boot / resume. */
export function initAutoSteps(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  const w = window as unknown as { __wellbeeSteps?: (steps: number) => void };
  w.__wellbeeSteps = (steps: number) => {
    if (Number.isFinite(steps) && steps > 0) void syncAutoSteps(steps);
  };
  const pull = () => {
    const b = bridge();
    if (!b?.getTodaySteps) return;
    const n = b.getTodaySteps();
    if (n > 0) void syncAutoSteps(n);
  };
  pull();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pull();
  });
}
