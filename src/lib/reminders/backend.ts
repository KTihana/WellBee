import type { PlannedReminder } from './core.ts';

export type ReminderPermission = 'granted' | 'denied' | 'default' | 'unsupported';

/**
 * Where reminders are delivered. THE EXTENSION POINT for the APK:
 *  - `webBackend` (web.ts): shows a Notification while the app is open (the runner calls `sync` every minute / on focus).
 *  - a future `androidBackend` (Capacitor LocalNotifications): `sync` cancels and re-schedules the whole planned list as real
 *    OS notifications that fire with the app closed, and `request` asks for POST_NOTIFICATIONS / exact alarms.
 * The runner, the sheets and Settings only talk to this interface and to `planReminders` (pure, tested).
 */
export interface ReminderBackend {
  id: 'web' | 'android';
  /** current permission without prompting ('unsupported' = no notifications possible here, e.g. plain http) */
  permission(): ReminderPermission;
  /** ask the user once; resolves to the new state */
  request(): Promise<ReminderPermission>;
  /**
   * Hand over the upcoming reminders (sorted, not yet fired, at most a week ahead). The web backend shows the due ones and
   * returns their ids (the runner records them as fired); a native backend schedules all of them and returns [].
   */
  sync(planned: PlannedReminder[], now: number, show: (r: PlannedReminder) => void): Promise<string[]>;
}
