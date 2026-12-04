import type { ReactNode } from 'react';

interface Props { value: number; max: number; size?: number; stroke?: number; outlined?: boolean; children?: ReactNode }

export function ProgressRing({ value, max, size = 110, stroke = 10, outlined, children }: Props) {
  const r = (size - stroke) / 2 - 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="ui-ring" style={{ width: size, height: size }} role="img" aria-label={`${value} / ${max}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="ui-ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle className="ui-ring__fill" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
        {outlined && <>
          <circle className="ui-ring__edge" cx={size / 2} cy={size / 2} r={r + stroke / 2} fill="none" />
          <circle className="ui-ring__edge" cx={size / 2} cy={size / 2} r={r - stroke / 2} fill="none" />
        </>}
      </svg>
      <div className="ui-ring__label">{children ?? value}</div>
    </div>
  );
}
