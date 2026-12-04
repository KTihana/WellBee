import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import type { Adjustment } from '../../lib/phase-plan.ts';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import './planStrings.ts';
import '../../styles/phase-plan.css';

/** Strings of one adjustment: its tag ("Lighter today"), the Why? text. */
export const adjustTag = (a: Adjustment) => `today.phase.${a.kind}.tag`;

/** The quiet line under an adjusted plan row: tag + Why? (reasoning and honest evidence level) and a one-tap "Keep original" (or "Hide" for the meal idea). */
export function PhaseNote({ adj, onKeep }: { adj: Adjustment; onKeep: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="plan__note" data-testid={`plan-note-${adj.kind}`}>
      <div className="plan__note-row">
        <span className="plan__tag">{t(adjustTag(adj))}</span>
        <span className="plan__dot" aria-hidden="true">·</span>
        <Disclosure open={open} onToggle={() => setOpen(!open)} testId={`plan-why-${adj.kind}`}>{t('cycle.why')}</Disclosure>
        <span className="plan__dot" aria-hidden="true">·</span>
        <button type="button" className="plan__keep" onClick={onKeep} data-testid={`plan-keep-${adj.kind}`}>{t(adj.kind === 'ironMeal' ? 'today.phase.hide' : 'today.phase.keep')}</button>
      </div>
      {open && (
        <div className="plan__why">
          <p className="ui-muted">{t(`today.phase.${adj.kind}.${adj.reason}`)}</p>
          <EvidenceBadge level={adj.evidence.level} />
        </div>
      )}
    </div>
  );
}
