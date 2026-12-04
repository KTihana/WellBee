import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import { RecReason } from '../dna/DnaReason.tsx';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import '../dna/whyStrings.ts';
import './strings.ts';
import type { Tip } from './dnaTips.ts';

const TARGETS: Record<Tip['id'], readonly string[]> = {
  rep: ['fitness.repRange', 'fitness.emphasis'],
  joint: ['fitness.injuryPrevention'],
  rest: ['fitness.recoveryDays'],
};

/** "Why?" under a DNA tip: the shared DNA reason block per marker. Preliminary markers appear only as early evidence. */
export function TipWhy({ tip, lean }: { tip: Tip; lean?: 'power' | 'endurance' }) {
  const { t } = useTranslation();
  const recs = useDnaRecs('fitness');
  const [open, setOpen] = useState(false);
  const solid = recs.defaults.filter((r) => TARGETS[tip.id].includes(r.target));
  const early = recs.early.filter((r) => TARGETS[tip.id].includes(r.target));
  if (!solid.length && !early.length) return null;
  return (
    <div className="fit-tip__why">
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="fit-tip-why">{t('dna.why.label')}</Disclosure>
      {open && (
        <div className="fit-tip__whybody" data-testid="fit-tip-why-body">
          {tip.id === 'rep' && lean && <p className="ui-muted">{t(`fit.tips.lean.${lean}`)}</p>}
          <RecReason recs={solid} showChange={false} />
          <RecReason recs={early} early showChange={false} />
          <p className="ui-muted">{t('fit.tips.note')}</p>
        </div>
      )}
    </div>
  );
}
