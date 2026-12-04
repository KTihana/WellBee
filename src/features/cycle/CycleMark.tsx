import { useTranslation } from 'react-i18next';
import type { Phase } from '../../lib/cycle.ts';
import type { CycleDayMark, CycleMarkKind } from './overlay.ts';
import './strings.ts';

/** Small cycle dot for a day heading (calendar week and day views), coloured like the day's cell; dashed = expected period. */
export function CycleChip({ mark, tone }: CycleDayMark) {
  const { t } = useTranslation();
  return <span className="cycle-chip" data-cyc={tone} data-cycle={mark ?? undefined} role="img" aria-label={t(mark ? `cycle.legend.${mark}` : `cycle.${tone}`)} data-testid="cycle-chip" />;
}

const MARKS: CycleMarkKind[] = ['period', 'expected', 'ovulation', 'fertile'];
const PHASES: Phase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];

/** The always-visible key under the calendar while the Period overlay is on (same look as the mood legend): a swatch in the cell colour + a few plain words per mark and per phase colour in view. */
export function CycleKey({ days }: { days: CycleDayMark[] }) {
  const { t } = useTranslation();
  const marks = MARKS.filter((m) => days.some((d) => d.mark === m));
  const phases = PHASES.filter((p) => days.some((d) => !d.mark && d.tone === p));
  const tone = (m: CycleMarkKind): Phase => (m === 'period' || m === 'expected' ? 'menstrual' : 'ovulatory');
  return (
    <ul className="mood-legend cycle-key" aria-label={t('cycle.overlay')} data-testid="cycle-key">
      {marks.map((m) => <li key={m} className="mood-legend__item"><span className="cycle-key__dot" data-cyc={tone(m)} data-cycle={m} aria-hidden="true" /><span><b>{t(`cycle.legend.${m}`)}</b> · {t(`cycle.key.${m}`)}</span></li>)}
      {phases.map((p) => <li key={p} className="mood-legend__item"><span className="cycle-key__dot" data-cyc={p} aria-hidden="true" /><span><b>{t(`cycle.${p}`)}</b> · {t('cycle.key.tint')}</span></li>)}
    </ul>
  );
}
