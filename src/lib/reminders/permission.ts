import { useSettings } from '../../store/settings.ts';
import type { ReminderBackend, ReminderPermission } from './backend.ts';
import { webBackend } from './web.ts';

/** The active backend. The APK build swaps in the native one here. */
export let backend: ReminderBackend = webBackend;
export const setReminderBackend = (b: ReminderBackend) => { backend = b; };

/**
 * Called at the moment the user turns a reminder on (item, routine or the Settings switch). Asks for permission once if it
 * has never been asked, then turns the master switch on. Returns the resulting state; when it is not 'granted' nothing is
 * active and the caller shows one friendly line (the item's own setting stays saved). Never prompts again once denied.
 */
export async function ensureReminders(b: ReminderBackend = backend): Promise<ReminderPermission> {
  const p = b.permission() === 'default' ? await b.request() : b.permission();
  if (p === 'granted') useSettings.getState().setRemindersOn(true);
  return p;
}
