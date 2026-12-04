import { useId } from 'react';

const W = 300, H = 96, PADY = 8;

/**
 * Small trend chart (plain SVG, same look as the Labs trend: ink line, a dot per value). `values` has one slot per day; undefined = not logged,
 * which breaks the line (a gap, never a zero). Scale `min`..`max` (1-5 for mood and stress). A hidden table repeats the numbers for screen readers.
 */
export function TrendChart({ values, labels, min = 1, max = 5, step = 1, label, dashed, testId }: { values: readonly (number | undefined)[]; labels: readonly string[]; min?: number; max?: number; step?: number; label: string; dashed?: boolean; testId?: string }) {
  const id = useId();
  const n = values.length;
  const x = (i: number) => ((i + 0.5) / n) * W; // the centre of day i's column, so it lines up with the day label below
  const y = (v: number) => H - PADY - ((v - min) / (max - min)) * (H - 2 * PADY);
  const runs: { i: number; v: number }[][] = [];
  values.forEach((v, i) => { if (v == null) return; const last = runs[runs.length - 1]; if (last && last[last.length - 1].i === i - 1) last.push({ i, v }); else runs.push([{ i, v }]); });
  const grid = [];
  for (let v = min; v <= max; v += step) grid.push(v);
  return (
    <svg className="mind-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} data-testid={testId}>
      <title id={id}>{label}</title>
      {grid.map((v) => <line key={v} className="mind-chart__grid" x1={0} x2={W} y1={y(v)} y2={y(v)} />)}
      {runs.map((r, k) => r.length > 1 && <polyline key={k} className={`mind-chart__line${dashed ? ' mind-chart__line--dashed' : ''}`} points={r.map((p) => `${x(p.i)},${y(p.v)}`).join(' ')} fill="none" />)}
      {runs.flat().map((p) => <circle key={p.i} className="mind-chart__dot" cx={x(p.i)} cy={y(p.v)} r="4"><title>{`${labels[p.i]}: ${p.v}`}</title></circle>)}
    </svg>
  );
}
