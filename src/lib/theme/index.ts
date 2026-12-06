import { useEffect } from 'react';
import { normalizeTheme, useSettings, type ThemeChoice } from '../../store/settings';
import { isBlueLightActive, type BlueLightPref } from './blueLight';

export { useCyclePhase, type CyclePhase } from './cycle';
export { isBlueLightActive, DEFAULT_BLUE_LIGHT, type BlueLightPref } from './blueLight';

/** Browser chrome colour (meta theme-color) per theme: the top of the page gradient. */
export const THEME_COLOR: Record<ThemeChoice, string> = { light: '#ffd9a8', lavender: '#d9c8ff', meadow: '#fff0c4', mono: '#ffffff' };
const NIGHT_THEME_COLOR = '#16110d';

/** Dev-only `?theme=light|lavender|meadow|mono` override (read once, hash or search), for headless screenshots. */
const devTheme: ThemeChoice | null = (() => {
  if (!import.meta.env.DEV) return null;
  const v = /[?&]theme=(light|lavender|meadow|mono)\b/.exec(location.href)?.[1];
  return (v as ThemeChoice) ?? null;
})();

/** Writes <html data-theme>, <html data-night>, and theme-color. */
export function applyAppearance(doc: Document, theme: ThemeChoice, night = false) {
  const el = doc.documentElement;
  el.dataset.theme = theme;
  if (night) el.dataset.night = 'on';
  else delete el.dataset.night;
  delete el.dataset.accent; // old versions tinted the app by cycle phase; never any more
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? NIGHT_THEME_COLOR : THEME_COLOR[theme]);
}

/** Keeps <html data-theme> and automatic low-blue-light <html data-night> in step with settings and wall-clock time. */
export function useThemeSync() {
  const choice: ThemeChoice = useSettings((s) => s.theme);
  const blueLight: BlueLightPref = useSettings((s) => s.blueLight);
  useEffect(() => {
    const run = () => applyAppearance(document, devTheme ?? normalizeTheme(choice), isBlueLightActive(blueLight));
    run();
    const onVis = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', run);
    const id = blueLight?.on ? window.setInterval(run, 60_000) : 0;
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', run);
      if (id) window.clearInterval(id);
    };
  }, [choice, blueLight]);
}
