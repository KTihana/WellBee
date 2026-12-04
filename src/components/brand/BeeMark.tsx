import { useId } from 'react';
import './brand.css';

interface BeeMarkProps {
  animated?: boolean;
  size?: number;
  className?: string;
}

/** WellBee mascot SVG mark (viewBox 0 0 120 120) with unique clipPath id and optional wing flutter. */
export function BeeMark({ animated = false, size, className = '' }: BeeMarkProps) {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 120 120"
      width={size ?? '100%'}
      height={size ?? 'auto'}
      xmlns="http://www.w3.org/2000/svg"
      className={`bee-mark${animated ? ' bee-mark--anim' : ' bee-mark--still'} ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <ellipse cx="60" cy="70" rx="32" ry="30" />
        </clipPath>
      </defs>
      <g className="bee-mark__strokes" stroke="#1a1a1a" strokeLinejoin="round" strokeLinecap="round">
        <g className="bee-mark__wl">
          <ellipse cx="28" cy="52" rx="12" ry="22" transform="rotate(-38 28 52)" fill="#efe5ff" />
        </g>
        <g className="bee-mark__wr">
          <ellipse cx="92" cy="52" rx="12" ry="22" transform="rotate(38 92 52)" fill="#efe5ff" />
        </g>
        <path d="M54 42 Q54 28 49 19" fill="none" />
        <path d="M66 42 Q66 28 71 19" fill="none" />
        <circle cx="48" cy="16" r="4.5" fill="#7c3aed" />
        <circle cx="72" cy="16" r="4.5" fill="#7c3aed" />
        <path d="M55 99 L60 109 L65 99 Z" fill="#1a1a1a" />
        <ellipse cx="60" cy="70" rx="32" ry="30" fill="#ffc93c" />
        <g clipPath={`url(#${clipId})`} stroke="none" fill="#1a1a1a">
          <rect x="20" y="79" width="80" height="7" />
          <rect x="20" y="91" width="80" height="7" />
        </g>
        <ellipse cx="60" cy="70" rx="32" ry="30" fill="none" />
      </g>
      <circle cx="49" cy="63" r="3.8" fill="#1a1a1a" />
      <circle cx="71" cy="63" r="3.8" fill="#1a1a1a" />
      <ellipse cx="42" cy="71" rx="5" ry="3.4" fill="#ff9db5" />
      <ellipse cx="78" cy="71" rx="5" ry="3.4" fill="#ff9db5" />
      <path className="bee-mark__smile" d="M54 70 Q60 77 66 70" fill="none" stroke="#1a1a1a" strokeLinecap="round" />
    </svg>
  );
}

/** Horizontal WellBee wordmark (bee mark + WellBee). */
export function BeeWordmark({ size = 34, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`bee-wordmark ${className}`.trim()}>
      <BeeMark size={size} />
      <span className="bee-wordmark__text">Well<b>Bee</b></span>
    </span>
  );
}
