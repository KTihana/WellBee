import { readyTitle } from '../../features/fitness/names.ts';
import { dueReminders, type PlannedReminder } from './core.ts';
import type { ReminderBackend, ReminderPermission } from './backend.ts';
import { reminderBody } from './web.ts';

interface NativeReminderBridge {
  getNotificationPermission?: () => string;
  requestNotificationPermission?: () => void;
  scheduleReminders?: (json: string) => void;
  showNotificationNow?: (title: string, body: string) => void;
}

export function getNativeReminderBridge(): NativeReminderBridge | null {
  if (typeof window === 'undefined') return null;
  const b = (window as unknown as { WellBeeNative?: NativeReminderBridge }).WellBeeNative;
  return b?.getNotificationPermission ? b : null;
}

/** Native Android APK reminder backend using Android NotificationManager + AlarmManager. */
export const androidBackend: ReminderBackend = {
  id: 'android',
  permission(): ReminderPermission {
    const b = getNativeReminderBridge();
    if (!b?.getNotificationPermission) return 'unsupported';
    const st = b.getNotificationPermission();
    return st === 'granted' || st === 'denied' || st === 'default' ? st : 'default';
  },
  request(): Promise<ReminderPermission> {
    const b = getNativeReminderBridge();
    if (!b?.requestNotificationPermission) return Promise.resolve('unsupported');
    return new Promise((resolve) => {
      const w = window as unknown as { __wellbeeNotifPermResult?: (res: string) => void };
      const timer = window.setTimeout(() => resolve(this.permission()), 20000);
      w.__wellbeeNotifPermResult = (res: string) => {
        window.clearTimeout(timer);
        w.__wellbeeNotifPermResult = undefined;
        resolve(res === 'granted' ? 'granted' : 'denied');
      };
      b.requestNotificationPermission?.();
    });
  },
  async sync(planned: PlannedReminder[], now: number, show: (r: PlannedReminder) => void): Promise<string[]> {
    const b = getNativeReminderBridge();
    if (!b || this.permission() !== 'granted') return [];
    const due = dueReminders(planned, now);
    for (const r of due) {
      b.showNotificationNow?.(readyTitle(r.title), reminderBody(r));
      show(r);
    }
    const upcoming = planned
      .filter((r) => r.fireAt > now)
      .slice(0, 40)
      .map((r) => ({ id: r.id, at: r.fireAt, title: readyTitle(r.title), body: reminderBody(r) }));
    if (upcoming.length) {
      b.scheduleReminders?.(JSON.stringify(upcoming));
    }
    return due.map((r) => r.id);
  },
};
