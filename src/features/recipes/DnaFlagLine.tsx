import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import type { DnaFlag } from '../../lib/recipes/dnaFlags.ts';
import './strings.ts';

/** A quiet "Contains dairy · Why?" line, like the barcode vegetarian warning. Renders nothing when no flag is hit. */
export function DnaFlagLine({ flags, testId = 'dna-flag' }: { flags: DnaFlag[]; testId?: string }) {
  const { t } = useTranslation();
  const [why, setWhy] = useState(false);
  if (!flags.length) return null;
  return (
    <div className="scancard" data-testid={testId}>
      <div className="scancard__veg">
        <span className="scancard__vegtext">{flags.map((f) => t(`dnaflag.${f}`)).join(' · ')}</span>
        <Disclosure open={why} onToggle={() => setWhy(!why)} testId={`${testId}-why`}>{t('dnaflag.why')}</Disclosure>
      </div>
      {why && flags.map((f) => <p key={f} className="ui-muted scancard__line">{t(`dnaflag.why${f[0]!.toUpperCase()}${f.slice(1)}`)}</p>)}
    </div>
  );
}
