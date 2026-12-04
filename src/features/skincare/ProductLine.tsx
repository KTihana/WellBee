import type { TFunction } from 'i18next';
import type { RoutineStep } from '../../lib/skin/routine.ts';
import { stepLabel } from './labels.ts';
import { NightGlyph } from './NightGlyph.tsx';

/** Small tag on the product line of an active step (Retinoid / Azelaic / Exfoliant). Plain days have none. */
export function ActiveTag({ step, t }: { step: RoutineStep; t: TFunction }) {
  const n = step.key === 'active' ? (step.type === 'retinoid' ? 'R' : step.type === 'azelaic' ? 'A' : 'G') : null;
  return n ? <span className="skin-tag skin-tag--inline" data-night={n}><NightGlyph night={n} size={12} />{t(`skin.tag.${n}`)}</span> : null;
}

/** One compact line: the shelf product per step, or the step's own name (muted) when nothing on the shelf fits. The buffer step is for the guided routine only. */
export function Line({ steps, t }: { steps: RoutineStep[]; t: TFunction }) {
  return <>{steps.filter((s) => s.key !== 'buffer' && !s.addon).map((s, i) => <span key={i}>{i > 0 && ' \u00b7 '}{s.product ? s.product.name : <span className="skin-dim">{stepLabel(s, t)}</span>}<ActiveTag step={s} t={t} /></span>)}</>;
}
