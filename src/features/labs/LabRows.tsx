import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Check, ChevronRight } from 'lucide-react';
import type { LabReport } from '../../lib/db/entities.ts';
import { flagOf, labName, seriesFor, type LabFlag, type LabPoint, type LabTest } from '../../lib/labs/tests.ts';
import { shortDay } from '../calendar/dates.ts';
import './strings.ts';

/** Where the value sits on a small scale: the usual range is the soft band, the dot is the latest result. */
export function RangeMarker({ test, value }: { test: Pick<LabTest, 'low' | 'high'>; value: number }) {
  const { low, high } = test;
  const w = low !== undefined && high !== undefined ? high - low : 0;
  const lo = low !== undefined && high !== undefined ? Math.max(0, low - w / 2) : 0;
  const hi = low !== undefined && high !== undefined ? high + w / 2 : high !== undefined ? high * 1.5 : (low ?? 1) * 2;
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo || 1)) * 100))}%`;
  const from = low !== undefined ? at(low) : '0%', to = high !== undefined ? at(high) : '100%';
  return (
    <span className="labrow__marker" aria-hidden="true" data-testid="lab-marker">
      <span className="labrow__band" style={{ insetInlineStart: from, insetInlineEnd: `calc(100% - ${to})` }} />
      <span className="labrow__dot" style={{ insetInlineStart: at(value) }} />
    </span>
  );
}

/** A tiny trend line for the list (3 or more results only). */
function Mini({ points }: { points: LabPoint[] }) {
  const W = 56, H = 24, P = 3;
  const vals = points.map((p) => p.value), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const xy = points.map((p, i) => `${P + (i / (points.length - 1)) * (W - 2 * P)},${H - P - ((p.value - lo) / span) * (H - 2 * P)}`);
  return <svg className="labrow__spark" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-testid="lab-mini"><polyline className="labs__line" points={xy.join(' ')} fill="none" /></svg>;
}

export interface LabEntry { test: LabTest; points: LabPoint[]; flag: LabFlag }
/** Out-of-range tests first, then the most recently measured. */
export function labEntries(reports: LabReport[], tests: readonly LabTest[], skip: string[] = []): LabEntry[] {
  return tests.filter((x) => !skip.includes(x.id)).map((test) => { const points = seriesFor(reports, test.id); return { test, points, flag: points.length ? flagOf(test, points[points.length - 1].value) : ('normal' as LabFlag) }; })
    .filter((e) => e.points.length)
    .sort((a, b) => Number(a.flag === 'normal') - Number(b.flag === 'normal') || b.points[b.points.length - 1].date.localeCompare(a.points[a.points.length - 1].date));
}

/** One compact row per test: name, latest value and unit, range marker, tiny trend line. Tap opens the full view. */
export function LabRow({ entry, onOpen }: { entry: LabEntry; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const { test, points, flag } = entry;
  const last = points[points.length - 1];
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const Icon = flag === 'normal' ? Check : flag === 'low' ? ArrowDown : ArrowUp;
  return (
    <button type="button" className="labrow" onClick={onOpen} data-testid="lab-row" data-test={test.id} data-flag={flag}>
      <span className="labrow__name"><b>{labName(test, i18n.language)}</b><span className="labrow__flag" data-flag={flag}><Icon className="nav-icon" aria-hidden="true" />{t(`labs.flag.${flag}`)} · {shortDay(last.date, i18n.language)}</span></span>
      {points.length >= 3 && <Mini points={points} />}
      <span className="labrow__val"><b data-testid="lab-latest">{last.value.toLocaleString(loc, { maximumFractionDigits: 2 })}</b> <span className="ui-muted">{test.unit}</span></span>
      <RangeMarker test={test} value={last.value} />
      <ChevronRight className="nav-icon labrow__go" aria-hidden="true" />
    </button>
  );
}
export const useEntries = (reports: LabReport[], tests: readonly LabTest[], skip: string[]) => useMemo(() => labEntries(reports, tests, skip), [reports, tests, skip.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
