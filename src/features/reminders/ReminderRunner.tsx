import { useEffect } from 'react';
import { useToast } from '../../lib/log/toast.ts';
import { onLogChange } from '../../lib/log';
import { backend } from '../../lib/reminders/permission.ts';
import { runReminders } from '../../lib/reminders/runner.ts';
import { reminderBody } from '../../lib/reminders/web.ts';
import { useSettings } from '../../store/settings.ts';
import './strings.ts';

/**
 * Mounted once while unlocked. While the app is open it checks every minute, when the tab regains focus and when the calendar
 * changes. Due reminders show a notification (when allowed) and, if the app is in the foreground, a small in-app toast.
 * Does nothing while the master switch is off. Browser limit: nothing fires with the app closed (the APK backend will).
 */
export function ReminderRunner() {
  const on = useSettings((s) => s.remindersOn);
  useEffect(() => {
    if (!on) return;
    let busy = false;
    const show = (r: { title: string; time: string; kind: string; offsetMin: 0 | 10 | 30 }) => {
      if (!document.hidden) useToast.getState().show(`${r.title} · ${reminderBody(r)}`);
    };
    const tick = async () => {
      if (busy) return;
      busy = true;
      try { await runReminders(backend, show); } catch (e) { console.warn("reminders", e); } finally { busy = false; }
    };
    void tick();
    const id = window.setInterval(tick, 60_000);
    const onVis = () => { if (!document.hidden) void tick(); };
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', onVis);
    const off = onLogChange((s) => { if (s === 'calendarItems' || s === 'calendarCompletions') void tick(); });
    return () => { window.clearInterval(id); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', onVis); off(); };
  }, [on]);
  return null;
}
