import { useEffect, useState } from 'react';

/** Milliseconds since `active` became true, updated ~10 times a second. `paused` freezes it. */
export function useElapsed(active: boolean, paused = false, tickMs = 100): number {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!active || paused) return;
    const t0 = performance.now() - ms;
    const id = window.setInterval(() => setMs(performance.now() - t0), tickMs);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, paused, tickMs]);
  return ms;
}

/** The effective reduced-motion choice: html[data-motion] (settings) wins, else the OS preference. */
export function useReducedMotion(): boolean {
  const read = () => {
    const m = document.documentElement.dataset.motion;
    if (m === 'reduce') return true;
    if (m === 'full') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  const [r, setR] = useState(read);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const upd = () => setR(read());
    mq.addEventListener('change', upd);
    const mo = new MutationObserver(upd);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => { mq.removeEventListener('change', upd); mo.disconnect(); };
  }, []);
  return r;
}
