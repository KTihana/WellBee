import type { TeaType } from '../../lib/db/entities.ts';

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Semantic liquid tint for a tea (matches the Tea section redesign; auto-grayscales in Mono theme). */
export function teaColorFor(name: string, teaType: TeaType): string {
  if (teaType === 'green') return '#b8e0b8';
  if (teaType === 'matcha') return '#7cc488';
  if (teaType === 'black') return '#5c4033';
  if (teaType === 'oolong') return '#e8a86b';
  if (teaType === 'white') return '#f5ecd2';
  if (teaType === 'puerh') return '#8d5b4c';
  if (teaType === 'rooibos') return '#d96b43';
  // Herbal: pick flavour-appropriate tint
  const n = flat(name);
  if (/\b(ginger|dumbir|ingwer|chamomile|kamilica|kamille|lemon|limun|turmeric|kurkuma|linden|lipa|fennel|komorac)\b/i.test(n)) {
    return '#f0c869';
  }
  if (/\b(mint|menta|metvica|peppermint|spearmint|pfefferminz|nettle|kopriva|brennnessel|melissa|maticnjak|verbena|sage|kadulja)\b/i.test(n)) {
    return '#a8ddb5';
  }
  if (/\b(lavender|lavanda|lavendel|blueberry|borovnica)\b/i.test(n)) {
    return '#cbb6e8';
  }
  return '#f2a7b8'; // hibiscus / rosehip / fruit default
}

/** Outlined teacup / infuser icon with colored liquid fill (optically centered SVG). */
export function TeaCupIcon({
  color,
  filled = true,
  size = 24,
  className = '',
}: {
  color?: string;
  filled?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`tea-cup-svg ${className}`.trim()}
    >
      {/* Tea bag string & tag */}
      <path d="M12 3v6" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" />
      <rect x="9.5" y="3" width="5" height="2.4" rx="0.8" fill="currentColor" />
      {/* Liquid fill inside cup */}
      {filled && (
        <path
          d="M5.5 11.5h13v4.5a4.5 4.5 0 0 1-4.5 4.5h-4A4.5 4.5 0 0 1 5.5 16v-4.5Z"
          fill={color ?? '#b8e0b8'}
        />
      )}
      {/* Cup outline */}
      <path
        d="M5.5 9.5h13V16a4.5 4.5 0 0 1-4.5 4.5h-4A4.5 4.5 0 0 1 5.5 16V9.5Z"
        stroke="currentColor"
        style={{ strokeWidth: 'var(--stroke-icon)' }}
        strokeLinejoin="round"
      />
      {/* Liquid top line */}
      <path d="M5.8 11.8h12.4" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" />
    </svg>
  );
}

/** Compact colored rounded square swatch for tea type & recommendation chips. */
export function TeaSwatch({ color }: { color: string }) {
  return <span className="tea-swatch" style={{ backgroundColor: color }} aria-hidden="true" />;
}
