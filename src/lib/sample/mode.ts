/**
 * "Sample data" mode: the app runs on a SEPARATE IndexedDB database filled with made-up data, so her real data is never touched or mixed.
 * The flag lives in sessionStorage (this tab only): closing the tab always returns to the real data. Sync, backups, reminders and the
 * calendar export are off while it is on, so nothing made-up can leave the device.
 */
export const SAMPLE_DB_NAME = 'wellbee-sample';
const FLAG = 'wellbee.sample';

export function isSampleMode(): boolean {
  try { return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(FLAG) === '1'; } catch { return false; }
}
export function enterSample(): void { try { sessionStorage.setItem(FLAG, '1'); } catch { return; } location.reload(); }
export function exitSample(): void { try { sessionStorage.removeItem(FLAG); } catch { /* nothing */ } location.reload(); }
