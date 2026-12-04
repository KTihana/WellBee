import type { SkinNight } from '../../lib/db/entities.ts';

/** Small night glyph: shape differs per night (triangle R, ring A, diamond G, bar C) so it reads in Mono as well as in colour. */
export function NightGlyph({ night, size = 14 }: { night: SkinNight; size?: number }) {
  if (night === 'C') return null; // a rest night has no glyph
  return (
    <svg className="skin-glyph" data-night={night} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      {night === 'R' && <path d="M7 1.5 12.5 12H1.5Z" strokeLinejoin="round" />}
      {night === 'A' && <circle cx="7" cy="7" r="5" />}
      {night === 'G' && <path d="M7 1 13 7 7 13 1 7Z" strokeLinejoin="round" />}
    </svg>
  );
}
