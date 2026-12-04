/**
 * The synthetic demo DNA (`?dnaDemo=1`, src/features/dna/demo.ts) is a screenshot aid. The user runs the dev server, so DEV alone is not
 * a guard: demo mode also needs an explicit flag in this browser's localStorage (`localStorage.setItem('wellbee-dna-demo', '1')`),
 * shows a banner while it is on, is dropped from every link, and nothing derived from it is saved (see `blockDemoWrite`).
 */
export const DEMO_FLAG = 'wellbee-dna-demo';

const flagOn = (): boolean => { try { return localStorage.getItem(DEMO_FLAG) === '1'; } catch { return false; } };

/** Demo requested by this URL query AND explicitly enabled in this browser (dev builds only). */
export const demoRequested = (params: URLSearchParams): boolean => import.meta.env.DEV && flagOn() && params.get('dnaDemo') === '1';

/** Same check for non-React code (reads the current address, hash query included). */
export const demoActiveNow = (): boolean => import.meta.env.DEV && flagOn() && /[?&]dnaDemo=1(&|$)/.test(typeof location === 'undefined' ? '' : location.href);

/** True while demo DNA is on: the caller must not write anything that came from it. */
export const blockDemoWrite = (): boolean => demoActiveNow();
