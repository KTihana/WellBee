import type { DateKey } from '../../lib/db/entities.ts';

export interface ChartPoint { date: DateKey; value: number }

/** Indices to draw a dot on: every new best (a value above everything before it, the first point is the start, not a best) and the latest point. */
export function prDots(values: readonly number[]): Set<number> {
  const out = new Set<number>();
  let best = -Infinity;
  values.forEach((v, i) => { if (v > best) { if (i > 0) out.add(i); best = v; } });
  if (values.length) out.add(values.length - 1);
  if (values.length === 1) out.add(0);
  return out;
}
const PAD = 12; // percent headroom inside the plot

/**
 * One small line chart for strength and weight. Time on x (from..to), value on y. The line is --border-w thick (SVG, never stretched); the dots are plain
 * round spans placed in percent, so Chromium and WebKit draw them the same. An optional dashed goal line. Fixed plot height (CSS).
 */
export function LineChart({ points, unit, label, goal, dots = 'all', tone = 'ink', decimals = 0, locale = 'en-GB', fromLabel, toLabel, testId }: {
  points: ChartPoint[]; from?: DateKey; to?: DateKey; unit: string; label: string; goal?: number; /** 'pr' draws a dot only at new bests and the latest point (a thin line otherwise) */ dots?: 'all' | 'pr'; tone?: 'ink' | 'accent'; decimals?: number; locale?: string; fromLabel: string; toLabel: string; testId?: string;
}) {
  const vals = [...points.map((p) => p.value), ...(goal != null ? [goal] : [])];
  if (!vals.length) return null;
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 1) { const mid = (hi + lo) / 2; lo = mid - 0.5; hi = mid + 0.5; }
  const x = (i: number) => (points.length <= 1 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (100 - 2 * PAD);
  const num = (v: number) => v.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const show = dots === 'pr' ? prDots(points.map((p) => p.value)) : null;
  const line = points.map((p, i) => `${x(i).toFixed(2)},${y(p.value).toFixed(2)}`).join(' ');
  return (
    <div className="fit-chart" data-testid={testId} data-tone={tone} role="img" aria-label={`${label}: ${num(points[0]?.value ?? vals[0])} - ${num(points[points.length - 1]?.value ?? vals[0])} ${unit}`}>
      <div className="fit-chart__y" aria-hidden="true"><span>{num(hi)} {unit}</span><span>{num(lo)} {unit}</span></div>
      <div className="fit-chart__plot">
        <svg className="fit-chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {goal != null && <line className="fit-chart__goal" x1="0" x2="100" y1={y(goal)} y2={y(goal)} vectorEffect="non-scaling-stroke" />}
          {points.length > 1 && <polyline points={line} className="fit-chart__line" vectorEffect="non-scaling-stroke" />}
        </svg>
        {points.map((p, i) => (show && !show.has(i) ? null : <span key={p.date} className="fit-chart__dot" style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }} />))}
      </div>
      <div className="fit-chart__x" aria-hidden="true"><span>{fromLabel}</span><span>{toLabel}</span></div>
    </div>
  );
}
