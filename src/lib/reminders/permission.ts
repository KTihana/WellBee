import { useSettings } from '../../store/settings.ts';
import type { ReminderBackend, ReminderPermission } from './backend.ts';
import { androidBackend, getNativeReminderBridge } from './android.ts';
import { webBackend } from './web.ts';

/** The active backend. Uses native Android notifications in the APK, web Notification API in browsers. */
export let backend: ReminderBackend = getNativeReminderBridge() ? androidBackend : webBackend;
export const setReminderBackend = (b: ReminderBackend) => { backend = b; };

/**
 * Called at the moment the user turns a reminder on (item, routine or the Settings switch). Asks for permission once if it
 * has never been asked, then turns the master switch on. Returns the resulting state; when it is not 'granted' nothing is
 * active and the caller shows one friendly line (the item's own setting stays saved). Never prompts again once denied.
 */
export async function ensureReminders(b: ReminderBackend = backend): Promise<ReminderPermission> {
  const active = b === webBackend && getNativeReminderBridge() ? androidBackend : b;
  const p = active.permission() === 'default' ? await active.request() : active.permission();
  if (p === 'granted') useSettings.getState().setRemindersOn(true);
  return p;
}
