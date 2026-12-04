import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Syringe } from 'lucide-react';
import { Card } from '../../components/ui';
import { useSectionOn } from '../../lib/sections';
import { dueNow } from '../../lib/peptides.ts';
import { useName } from './PeptideCards.tsx';
import { usePeptides } from './data.ts';
import { DoseSheet } from './DoseSheet.tsx';
import './strings.ts';
import './peptides.css';

/** Today: one line when a peptide dose is due (today or late). One tap opens the dose sheet; nothing at all while the section is off or nothing is due. */
export function PeptideDueRow() {
  const on = useSectionOn('peptides');
  if (!on) return null;
  return <Inner />;
}
function Inner() {
  const { t } = useTranslation();
  const name = useName();
  const data = usePeptides();
  const [open, setOpen] = useState<string | null>(null);
  const due = data.peptides.find((p) => dueNow(data.next(p)));
  if (!due) return null;
  const late = data.next(due)!.state === 'overdue';
  return (
    <Card className="pept-due" data-testid="pept-due">
      <button type="button" className="pept-row" onClick={() => setOpen(due.id)} data-testid="pept-due-open">
        <Syringe className="nav-icon" aria-hidden="true" />
        <span className="pept-row__main"><b>{t('pept.today.dueRow', { name: name(due) })}</b><span className="ui-muted">{t(late ? 'pept.today.dueRowLate' : 'pept.today.dueRowToday')}</span></span>
      </button>
      <DoseSheet open={open !== null} onClose={() => setOpen(null)} data={data} peptideId={open ?? undefined} />
    </Card>
  );
}
