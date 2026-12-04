import { Capacitor } from '@capacitor/core';

/**
 * The "Home server" for the Android app (docs/android.md). The browser build talks to the origin that served it (relative /api/sync);
 * the APK has no server of its own, so it calls the Mac over home Wi-Fi at this address. Nothing here ever leaves the home network.
 */
export const DEFAULT_HOME_SERVER = 'https://192.168.0.69:3443';
const KEY = 'wellbee-home-server';

export const isNative = (): boolean => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

/** "192.168.0.69:3443", "https://mac.local:3443/" -> "https://mac.local:3443". Null when it is not a usable address. */
export function normalizeServerUrl(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname) return null;
    return `${u.protocol}//${u.host}`;
  } catch { return null; }
}

export function getHomeServer(): string {
  try { const v = localStorage.getItem(KEY); const n = v ? normalizeServerUrl(v) : null; if (n) return n; } catch { /* storage blocked: default */ }
  return DEFAULT_HOME_SERVER;
}

/** Saves the address; returns the cleaned value, or null (nothing saved) when it is not valid. */
export function setHomeServer(input: string): string | null {
  const n = normalizeServerUrl(input);
  if (!n) return null;
  try { localStorage.setItem(KEY, n); } catch { /* storage blocked: lasts until the app closes only */ }
  return n;
}

/** Base for sync calls: relative on the web (same origin), the home server in the APK. */
export const syncBase = (native: boolean, home: string): string => (native ? `${home}/api/sync` : '/api/sync');
