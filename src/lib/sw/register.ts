import i18n from '../../i18n';
import { useToast } from '../log/toast.ts';
import { useLock } from '../../features/lock/lockStore.ts';
import './strings.ts';
import { isNative } from '../native/homeServer.ts';

const KEY = 'wellbee-sw-version';

/** Whether the offline app shell may run: https or localhost only (service workers need a secure context). */
export const swSupported = (): boolean => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext;

/**
 * Offline app shell (public/sw.js). Production builds only: in dev, Vite serves hundreds of live modules with HMR, which a cached
 * shell would break, so dev has no service worker (and drops any left over from a production run on the same origin).
 * A new version installs quietly and takes over the next time the app is opened; we never reload. If this open runs a newer
 * build than the last one, a small "Updated" toast shows once.
 */
export function registerServiceWorker(): void {
  if (!swSupported() || isNative()) return; // the APK already carries the whole app
  if (!import.meta.env.PROD) {
    void navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => void r.unregister())).catch(() => {});
    return;
  }
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').then(async () => {
      const reg = await navigator.serviceWorker.ready;
      const ctl = navigator.serviceWorker.controller ?? reg.active;
      if (!ctl) return;
      const version = await new Promise<string | null>((resolve) => {
        const ch = new MessageChannel();
        ch.port1.onmessage = (e) => resolve(typeof e.data === 'string' ? e.data : null);
        ctl.postMessage({ type: 'version' }, [ch.port2]);
        setTimeout(() => resolve(null), 2000);
      });
      if (!version) return;
      let prev: string | null = null;
      try { prev = localStorage.getItem(KEY); localStorage.setItem(KEY, version); } catch { /* storage blocked: no toast */ }
      if (prev && prev !== version) {
        // Show it once the app is unlocked and on screen (the lock screen has no toast host).
        const show = () => window.setTimeout(() => useToast.getState().show(i18n.t('offline.updated')), 600);
        if (useLock.getState().status === 'unlocked') show();
        else { const off = useLock.subscribe((st) => { if (st.status === 'unlocked') { off(); show(); } }); }
      }
    }).catch(() => { /* no service worker: the app still works online */ });
  });
}
