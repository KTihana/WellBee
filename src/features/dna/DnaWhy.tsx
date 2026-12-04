import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import type { DnaAdjust } from '../../lib/dna/resolve.ts';
import './whyStrings.ts';
import './why.css';

/** What changed and which gene / genotype / evidence caused it (the engine's trace). Used inside an existing "Why?" panel. */
export function DnaWhyBody({ adjust, unit, testId }: { adjust: DnaAdjust; unit: string; testId?: string }) {
  const { t } = useTranslation();
  const fmt = (n: number) => String(Math.round(n * 10) / 10);
  const seen = new Set<string>();
  const traces = adjust.traces.filter((tr) => (seen.has(tr.markerId) ? false : (seen.add(tr.markerId), true)));
  return (
    <div className="dna-why__body" data-testid={testId}>
          <p>{t('dna.why.intro', { from: fmt(adjust.baseline), to: fmt(adjust.amount), unit })}</p>
          <ul className="dna-why__list">
            {traces.map((tr) => (
              <li key={tr.markerId}>
                <Link to={`/dna?m=${encodeURIComponent(tr.markerId)}`}>{tr.gene} {tr.genotype}</Link>
                <span className="ui-muted"> · {t('dna.why.evidence', { level: t(`dna.evidence.${tr.evidence}`).toLowerCase() })}</span>
              </li>
            ))}
          </ul>
          <p className="ui-muted">{t('dna.why.note', { from: fmt(adjust.baseline), unit })}</p>
    </div>
  );
}

/** "Why?" under a DNA-driven number: a quiet disclosure that opens the body above. */
export function DnaWhy({ adjust, unit, testId }: { adjust: DnaAdjust; unit: string; testId?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="dna-why" data-testid={testId}>
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId={testId ? `${testId}-toggle` : undefined}>{t('dna.why.label')}</Disclosure>
      {open && <DnaWhyBody adjust={adjust} unit={unit} testId={testId ? `${testId}-body` : undefined} />}
    </div>
  );
}
