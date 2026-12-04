import { useTranslation } from 'react-i18next';
import { DnaReason, itemsFromRecs } from '../dna/DnaReason.tsx';
import '../dna/dnaStrings.ts';
import type { CycleDnaLine } from './dnaCycle.ts';

/** The DNA reason of each cycle finding, inside a Why? (no card of its own): the finding in plain words, then the shared DNA reason block. DNA is never a diagnosis. */
export function DnaLines({ lines }: { lines: CycleDnaLine[] }) {
  const { t } = useTranslation();
  if (!lines.length) return null;
  return (
    <ul className="cycle-dna">
      {lines.map(({ rec, early }) => (
        <li key={rec.id} className="cycle-dna__line" data-testid="cycle-dna-line">
          <span className="ui-muted">{t(`dna.val.${rec.value}`)}</span>
          <DnaReason items={itemsFromRecs([rec], early)} showChange={false} />
        </li>
      ))}
    </ul>
  );
}
