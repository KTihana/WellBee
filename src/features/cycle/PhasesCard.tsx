import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { phaseRanges, type CycleLayout, type Phase } from '../../lib/cycle.ts';
import './strings.ts';

/** "The 4 phases": one warm line per phase with its day range in her own cycle; the current phase is marked and bold. Dots match the ring. */
export function PhasesCard({ layout, phase }: { layout: CycleLayout; phase: Phase }) {
  const { t } = useTranslation();
  return (
    <Card className="cycle-phases ui-stack" data-testid="cycle-phases">
      <div className="ui-card__title">{t('cycle.phases.title')}</div>
      <ul className="cycle-phases__list">
        {phaseRanges(layout).map((r) => {
          const now = r.phase === phase;
          return (
            <li key={r.phase} className={`cycle-phase${now ? ' cycle-phase--now' : ''}`} aria-current={now ? 'true' : undefined} data-testid={`phase-${r.phase}`}>
              <span className={`cycle-legend__dot cycle-legend__dot--${r.phase}`} data-cyc={r.phase} aria-hidden="true" />
              <div className="cycle-phase__body">
                <div className="cycle-phase__head">{t(`cycle.${r.phase}`)} · {r.from === r.to ? t('cycle.phases.day', { n: r.from }) : t('cycle.phases.days', { from: r.from, to: r.to })}{now && <span className="cycle-phase__badge">{t('cycle.phases.here')}</span>}</div>
                <p className="cycle-phase__text">{t(`cycle.phases.${r.phase}`)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
