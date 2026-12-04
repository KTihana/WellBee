import { useId } from 'react';

/** Line-style tumbler (24 grid, 2px stroke like the lucide icons). `fill` 0..1 fills it from the bottom. */
export function Glass({ fill }: { fill: number }) {
  const id = useId();
  const top = 21 - 18 * fill; // inner water level: 3 (full) .. 21 (empty)
  return (
    <svg className="glass" viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <defs><clipPath id={id}><path d="M5.5 3h13l-1.6 16.6a2 2 0 0 1-2 1.8H9.1a2 2 0 0 1-2-1.8z" /></clipPath></defs>
      {fill > 0 && <rect className="glass__water" x="0" y={top} width="24" height={24 - top} clipPath={`url(#${id})`} stroke="none" />}
      <path d="M5.5 3h13l-1.6 16.6a2 2 0 0 1-2 1.8H9.1a2 2 0 0 1-2-1.8z" />
    </svg>
  );
}
