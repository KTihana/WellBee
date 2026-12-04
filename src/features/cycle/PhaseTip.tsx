import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplet } from 'lucide-react';
import { Card, Disclosure } from '../../components/ui';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import { selectPhaseTip, type TipTab } from './tipPick.ts';
import { useCycle } from './store.ts';
import './strings.ts';
import './phaseStrings.ts';

/** One small, warm phase tip with Why? and an evidence badge. Same card on Nutrition, Fitness, Sleep and Skincare; renders nothing without cycle data, while pregnant, or with no backed tip for the phase. */
export function PhaseTip({ tab, className = '' }: { tab: TipTab; className?: string }) {
  const { t } = useTranslation();
  const { loaded, model, paused } = useCycle();
  const [open, setOpen] = useState(false);
  const pick = loaded ? selectPhaseTip(tab, model, paused) : null;
  if (!pick) return null;
  return (
    <Card className={`phase-tip ${className}`.trim()} data-testid={`phase-tip-${tab}`} data-phase={pick.phase}>
      <span className="phase-tip__icon" aria-hidden="true"><Droplet className="nav-icon" /></span>
      <div className="phase-tip__body">
        <div className="phase-tip__kind">{t('cycle.thisPhase')} · {t(`cycle.${pick.phase}`)}</div>
        <p className="phase-tip__text">{t(`cycle.tab.${tab}.${pick.phase}.text`)}</p>
        <Disclosure open={open} onToggle={() => setOpen(!open)} testId={`phase-tip-why-${tab}`}>{t('cycle.why')}</Disclosure>
        {open && (
          <div className="phase-tip__why">
            <p className="ui-muted">{t(`cycle.tab.${tab}.${pick.phase}.why`)}</p>
            <EvidenceBadge level={pick.evidence} />
          </div>
        )}
      </div>
    </Card>
  );
}
