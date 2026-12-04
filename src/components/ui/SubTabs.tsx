import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router';

/** Pill sub-tab row: always one swipeable line, a soft fade on the side that has more, the selected pill scrolled into view (no layout shift). */
export function SubTabs({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const n = ref.current;
    if (!n) return;
    const more = () => {
      const l = n.scrollLeft > 1, r = n.scrollLeft < n.scrollWidth - n.clientWidth - 1;
      n.dataset.more = [l ? 'left' : '', r ? 'right' : ''].join(' ').trim();
    };
    const on = n.querySelector<HTMLElement>('.active');
    if (on) n.scrollLeft = Math.max(0, on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2);
    more();
    n.addEventListener('scroll', more, { passive: true });
    window.addEventListener('resize', more);
    return () => { n.removeEventListener('scroll', more); window.removeEventListener('resize', more); };
  }, [pathname]);
  return <nav ref={ref} className="subtabs" aria-label={label}>{children}</nav>;
}
