import { useEffect } from 'react';
import { useSettings, type TextSize } from '../../store/settings';

export const TEXT_SIZES: TextSize[] = ['default', 'large', 'larger', 'largest'];
/** Multiplier applied to every type token via --text-scale (styles/tokens.css). Mirrors the inline script in index.html. */
export const TEXT_SCALE: Record<TextSize, number> = { default: 1, large: 1.15, larger: 1.3, largest: 1.5 };

// Dev only: `?text=largest` override (screenshots).
const dev = (k: string) => (import.meta.env.DEV ? new RegExp(`[?&]${k}=(\\w+)`).exec(location.href)?.[1] : undefined);

export function applyA11y(size: TextSize) {
  const el = document.documentElement;
  if (size === 'default') delete el.dataset.text; else el.dataset.text = size;
  delete el.dataset.motion; // reduced motion always follows the OS (CSS media query); an old override is ignored
}

/** Keeps <html data-text> in step with the settings. */
export function useA11ySync() {
  const size = useSettings((s) => s.textSize);
  useEffect(() => {
    const ds = dev('text') as TextSize | undefined;
    applyA11y(ds && ds in TEXT_SCALE ? ds : size);
  }, [size]);
}
