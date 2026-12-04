import type { LabPoint, LabTest } from '../../lib/labs/tests.ts';

const W = 240, H = 56, PAD = 6;

/** Small trend line of one test: the usual range as a soft band, the line, a dot per result (the latest one filled). Plain SVG, currentColor. */
export function Spark({ points, test, label }: { points: LabPoint[]; test: Pick<LabTest, 'low' | 'high'>; label: string }) {
  if (points.length < 3) return null;
  const vals = points.map((p) => p.value);
  const lo = Math.min(...vals, test.low ?? Infinity), hi = Math.max(...vals, test.high ?? -Infinity);
  const span = hi - lo || 1;
  const y = (v: number) => H - PAD - ((v - lo) / span) * (H - 2 * PAD);
  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - 2 * PAD);
  const bandTop = test.high !== undefined ? y(test.high) : PAD, bandBot = test.low !== undefined ? y(test.low) : H - PAD;
  return (
    <svg className="labs__spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} data-testid="lab-spark">
      <rect className="labs__band" x={PAD} y={bandTop} width={W - 2 * PAD} height={Math.max(0, bandBot - bandTop)} rx="4" />
      <polyline className="labs__line" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" />
      {points.map((p, i) => <circle key={p.reportId + i} className={`labs__dot${i === points.length - 1 ? ' labs__dot--last' : ''}`} cx={x(i)} cy={y(p.value)} r="4" />)}
    </svg>
  );
}
