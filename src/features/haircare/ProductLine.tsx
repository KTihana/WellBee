import type { TFunction } from 'i18next';
import type { RoutineStep } from '../../lib/hair/routine.ts';
import { stepLabel } from './labels.ts';

/** One compact line: the shelf product per step, or the step's own name (muted) when nothing on the shelf fits. */
export function Line({ steps, t }: { steps: RoutineStep[]; t: TFunction }) {
  return <>{steps.map((s, i) => <span key={i}>{i > 0 && ' · '}{s.product ? s.product.name : <span className="hair-dim">{stepLabel(s, t)}</span>}</span>)}</>;
}
