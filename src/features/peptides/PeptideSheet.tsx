import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, RemoveButton, Segmented, StartedField } from '../../components/ui';
import type { PeptideRec } from '../../lib/db/peptide-entities.ts';
import { PlanField } from './PlanField.tsx';
import type { StepPlan } from '../../lib/peptides.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { startWhenOf, type StartWhen } from '../../lib/approxDate.ts';
import { dayKey } from '../water/water.ts';
import { addPeptide, savePeptide, stopPeptide } from './actions.ts';
import './strings.ts';
import './peptides.css';

/** Add a peptide (Retatrutide or another one by name), or rename / stop one. Stopping keeps its doses in the history. */
export function PeptideSheet({ open, onClose, entry }: { open: boolean; onClose: () => void; entry?: PeptideRec }) {
  return <Sheet open={open} onClose={onClose} labelledBy="peptide-sheet-title"><Form key={entry?.id ?? 'new'} onClose={onClose} entry={entry} /></Sheet>;
}
function Form({ onClose, entry }: { onClose: () => void; entry?: PeptideRec }) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<'retatrutide' | 'custom'>(entry?.preset ?? 'retatrutide');
  const [name, setName] = useState(entry?.preset === 'custom' ? entry.name : '');
  const today = dayKey();
  const [start, setStart] = useState<StartWhen | undefined>(entry ? startWhenOf(undefined, entry.startWhen) : { kind: 'date', date: today });
  const [plan, setPlan] = useState<StepPlan | undefined>(entry?.plan);
  const ok = preset === 'retatrutide' || name.trim() !== '';
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    if (entry) await savePeptide(entry, name, start, preset === 'retatrutide' ? plan : undefined); else await addPeptide(preset, name, start, preset === 'retatrutide' ? plan : undefined);
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="peptide-sheet">
      <div className="sheet__head"><h2 id="peptide-sheet-title" className="ui-card__title">{t('pept.sheet.peptideTitle')}</h2><CloseButton onClick={onClose} /></div>
      {!entry && <Segmented<'retatrutide' | 'custom'> label={t('pept.sheet.preset')} value={preset} onChange={setPreset}
        options={[{ value: 'retatrutide', label: t('pept.retatrutide'), testId: 'peptide-preset-retatrutide' }, { value: 'custom', label: t('pept.other'), testId: 'peptide-preset-custom' }]} />}
      {preset === 'custom' && (
        <div className="field"><span className="field__label">{t('pept.sheet.name')}</span>
          <input className="ui-input field__input" aria-label={t('pept.sheet.name')} placeholder={t('pept.sheet.namePh')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-autofocus="" data-testid="peptide-name" /></div>
      )}
      <StartedField value={start} onChange={setStart} today={today} testId="peptide-started" />
      {preset === 'retatrutide' && <PlanField plan={plan} onChange={setPlan} today={today} />}
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void stopPeptide(entry); }} data-testid="peptide-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="peptide-save">{t('pept.sheet.save')}</Button>
      </div>
    </form>
  );
}
