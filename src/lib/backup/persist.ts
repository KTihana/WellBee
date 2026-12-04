/**
 * Browser storage safety. WellBee's data lives in this browser's IndexedDB. Browsers may delete it when space runs low (Chrome,
 * Firefox) or after about 7 days without a visit (Safari, unless the site is added to the Home Screen). Asking for "persistent
 * storage" tells the browser not to evict it; Safari and Chrome grant it by their own rules (Chrome: installed or often used).
 */
const storage = () => (typeof navigator !== 'undefined' ? navigator.storage : undefined);

/** Ask the browser to keep the data. Returns whether it is kept now (undefined = this browser cannot say). Never throws. */
export async function requestPersistence(): Promise<boolean | undefined> {
  const s = storage();
  if (!s?.persist) return undefined;
  try { if (await s.persisted?.()) return true; return await s.persist(); } catch { return undefined; }
}
/** Whether the data is kept already (undefined = unknown). */
export async function isPersisted(): Promise<boolean | undefined> {
  try { return await storage()?.persisted?.(); } catch { return undefined; }
}
/** Opened from the Home Screen / installed (own storage counter in Safari). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
}
/** Safari (Mac, iPhone, iPad): the browser with the 7-day rule. Chrome, Firefox and Edge on iOS are WebKit too. */
export function isSafariLike(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua);
  return ios || (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\/|Android/.test(ua));
}
