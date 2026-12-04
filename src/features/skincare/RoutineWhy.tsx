import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import type { SkinProduct } from '../../lib/db/entities.ts';
import { RULE_SOURCES, rulesFor, type When } from '../../lib/skin/layering.ts';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import './layerStrings.ts';

/** One quiet "Why this order?" under the routine: the rules that apply to these products, each with its sources. */
export function RoutineWhy({ products, when }: { products: readonly SkinProduct[]; when: When }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rules = rulesFor(products, when);
  return (
    <div data-testid="skin-layer-why">
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="skin-layer-why-toggle">{t('skin.layer.why')}</Disclosure>
      {open && (
        <ul className="ui-stack" data-testid="skin-layer-why-text">
          {rules.map((id) => (
            <li key={id} className="ui-muted">
              <p>{t(`skin.layer.rule.${id}`)}</p>
              <p>
                {RULE_SOURCES[id].sources.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a className="ui-link" href={s.url} target="_blank" rel="noreferrer">{s.label}</a></span>)}
                {' '}<EvidenceBadge level={RULE_SOURCES[id].level} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
