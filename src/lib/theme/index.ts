import { useEffect } from 'react';
import { normalizeTheme, useSettings, type ThemeChoice } from '../../store/settings';

export { useCyclePhase, type CyclePhase } from './cycle';

/** Browser chrome colour (meta theme-color) per theme: the top of the page gradient. */
export const THEME_COLOR: Record<ThemeChoice, string> = { light: '#ffd9a8', lavender: '#d9c8ff', meadow: '#fff0c4', mono: '#ffffff' };

/** Dev-only `?theme=light|lavender|meadow|mono` override (read once, hash or search), for headless screenshots. */
const devTheme: ThemeChoice | null = (() => {
  if (!import.meta.env.DEV) return null;
  const v = /[?&]theme=(light|lavender|meadow|mono)\b/.exec(location.href)?.[1];
  return (v as ThemeChoice) ?? null;
})();

/** Writes <html data-theme> and theme-color. The pre-paint script in index.html does the first pass (same rules). */
export function applyAppearance(doc: Document, theme: ThemeChoice) {
  const el = doc.documentElement;
  el.dataset.theme = theme;
  delete el.dataset.accent; // old versions tinted the app by cycle phase; never any more
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

/** Keeps <html data-theme> in step with the setting. */
export function useThemeSync() {
  const choice: ThemeChoice = useSettings((s) => s.theme);
  useEffect(() => {
    const run = () => applyAppearance(document, devTheme ?? normalizeTheme(choice));
    run();
    const onVis = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', run);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', run); };
  }, [choice]);
}
