/**
 * One non-sensitive flag: she said "Not now" to the bundled DNA package (or removed her DNA). Kept in localStorage so the
 * choice survives locking and restarts; the package is then never offered again (the in-app import is the main path).
 * Wrapped in try/catch: private windows and blocked storage just mean "not declined".
 */
const KEY = 'wellbee.dna.packageDeclined';

export function packageDeclined(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function setPackageDeclined(v: boolean): void {
  try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
