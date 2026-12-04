import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Dumbbell, Moon, Utensils, type LucideIcon } from 'lucide-react';
import { Card, Disclosure } from '../../components/ui';
import type { Phase } from '../../lib/cycle.ts';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import { TIP_KINDS, tipEvidence, type TipKind } from './tips.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { dnaForPhase } from './dnaCycle.ts';
import { DnaLines } from './DnaLines.tsx';
import './strings.ts';

const ICON: Record<TipKind, LucideIcon> = { food: Utensils, training: Dumbbell, sleep: Moon };

/** "This phase": three one-line rows (food, training, sleep). Tap a row for the sentence; Why? under it has the reasoning and the honest evidence level. */
export function PhaseTips({ phase }: { phase: Phase }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<TipKind | null>(null);
  const [why, setWhy] = useState<TipKind | null>(null);
  const dna = dnaForPhase(useDnaRecs('cycle'), phase); // empty without DNA: nothing is rendered
  return (
    <Card className="cycle-tips ui-stack" data-testid="cycle-tips">
      <div className="ui-card__title">{t('cycle.thisPhase')} · {t(`cycle.${phase}`)}</div>
      <ul className="cycle-tips__list">
        {TIP_KINDS.map((k) => {
          const Icon = ICON[k];
          const isOpen = open === k;
          return (
            <li key={k} className="cycle-tip" data-testid={`tip-${k}`}>
              <button type="button" className="cycle-tip__row" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : k); setWhy(null); }} data-testid={`tip-row-${k}`}>
                <span className="cycle-tip__icon" aria-hidden="true"><Icon className="nav-icon" /></span>
                <span className="cycle-tip__summary"><span className="cycle-tip__kind">{t(`cycle.kind.${k}`)}</span><span className="cycle-tip__short">{t(`cycle.tips.${phase}.${k}.short`)}</span></span>
                <ChevronRight className={`nav-icon cycle-tip__chev${isOpen ? ' cycle-tip__chev--open' : ''}`} aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="cycle-tip__more">
                  <p className="cycle-tip__text">{t(`cycle.tips.${phase}.${k}.text`)}</p>
                  <Disclosure open={why === k} onToggle={() => setWhy(why === k ? null : k)} testId={`tip-why-${k}`}>{t('cycle.why')}</Disclosure>
                  {why === k && (
                    <div className="cycle-tip__why">
                      <p className="ui-muted">{t(`cycle.tips.${phase}.${k}.why`)}</p>
                      <EvidenceBadge level={tipEvidence(phase, k)} />
                      {k === 'food' && <DnaLines lines={dna} />}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
