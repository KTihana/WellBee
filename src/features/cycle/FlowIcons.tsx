import { useId } from 'react';
import type { Flow } from './symptoms.ts';

const DROP = 'M12 2.8C12 2.8 5.2 9.9 5.2 14.6a6.8 6.8 0 0 0 13.6 0C18.8 9.9 12 2.8 12 2.8z';

/** A drop that fills with the flow: a quarter (light) up to full (very heavy). 24px grid, 2px round stroke, currentColor like every icon. */
export function FlowDrop({ level }: { level: Flow }) {
  const id = `drop-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const top = 21.4 - (18.6 * level) / 4; // drop spans y 2.8 .. 21.4
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <clipPath id={id}><rect x="0" y={top} width="24" height={24 - top} /></clipPath>
      <path d={DROP} />
      <path d={DROP} fill="currentColor" clipPath={`url(#${id})`} />
    </svg>
  );
}
