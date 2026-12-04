import i18n from '../../i18n';
import { readyTitle } from '../../features/fitness/names.ts';
import { dueReminders, type PlannedReminder } from './core.ts';
import type { ReminderBackend, ReminderPermission } from './backend.ts';
import '../../features/reminders/strings.ts';

/** Deep link a reminder opens: the Calendar Day of the occurrence. */
export const reminderLink = (date: string) => `#/calendar?view=day&date=${date}`;

/** "In 10 min · 18:00 · Workout" / "18:00 · Workout" */
export function reminderBody(r: Pick<PlannedReminder, 'time' | 'kind' | 'offsetMin'>): string {
  const lead = r.offsetMin ? `${i18n.t('reminders.inMin', { n: r.offsetMin })} · ` : '';
  return `${lead}${r.time} · ${i18n.t(`calendar.kind.${r.kind}`)}`;
}

interface NotifEnv { Notification?: typeof Notification; isSecureContext?: boolean }
const env = (): NotifEnv => (typeof window === 'undefined' ? {} : (window as unknown as NotifEnv));

/** Permission state; 'unsupported' without the Notification API or without a secure context (plain http on the LAN). */
export function webPermission(e: NotifEnv = env()): ReminderPermission {
  if (!e.Notification || e.isSecureContext === false) return 'unsupported';
  return e.Notification.permission;
}

async function showOne(r: PlannedReminder): Promise<void> {
  const e = env();
  if (!e.Notification || webPermission(e) !== 'granted') return;
  const opts: NotificationOptions = { body: reminderBody(r), tag: r.key };
  // if a service worker ever exists it shows the notification (works when the page is in the background)
  const reg = typeof navigator !== 'undefined' && navigator.serviceWorker ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
  if (reg) { await reg.showNotification(readyTitle(r.title), { ...opts, data: { link: reminderLink(r.date) } }); return; }
  const n = new e.Notification(readyTitle(r.title), opts);
  n.onclick = () => { window.focus(); window.location.hash = reminderLink(r.date); n.close(); };
}

export const webBackend: ReminderBackend = {
  id: 'web',
  permission: () => webPermission(),
  async request() {
    const e = env();
    const now = webPermission(e);
    if (now !== 'default' || !e.Notification) return now;
    try { return (await e.Notification.requestPermission()) as ReminderPermission; } catch { return webPermission(); }
  },
  async sync(planned, now, show) {
    const due = dueReminders(planned, now);
    for (const r of due) { await showOne(r).catch(() => undefined); show(r); }
    return due.map((r) => r.id);
  },
};
