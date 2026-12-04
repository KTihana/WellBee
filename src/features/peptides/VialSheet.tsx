import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, Disclosure, RemoveButton, Segmented, SwitchRow } from '../../components/ui';
import type { VialRec } from '../../lib/db/peptide-entities.ts';
import { concentrationMgPerMl, peptideName } from '../../lib/peptides.ts';
import { parseNum } from '../../lib/readings.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { addVial, removeVial, updateVial } from './actions.ts';
import type { Peptides } from './data.ts';
import './strings.ts';
import './peptides.css';

/** A vial: strength is all that is needed; water, dates, fridge and notes sit behind "More". With water the concentration shows live. */
export function VialSheet({ open, onClose, data, entry, peptideId }: { open: boolean; onClose: () => void; data: Peptides; entry?: VialRec; peptideId?: string }) {
  return <Sheet open={open} onClose={onClose} labelledBy="vial-sheet-title"><Form key={entry?.id ?? peptideId ?? 'new'} onClose={onClose} data={data} entry={entry} peptideId={peptideId} /></Sheet>;
}
function Form({ onClose, data, entry, peptideId }: { onClose: () => void; data: Peptides; entry?: VialRec; peptideId?: string }) {
  const { t } = useTranslation();
  const uid = useId();
  const [pid, setPid] = useState(entry?.peptideId ?? peptideId ?? data.peptides[0]?.id ?? '');
  const [strength, setStrength] = useState(entry ? String(entry.strengthMg) : '');
  const [water, setWater] = useState(entry?.waterMl ? String(entry.waterMl) : '');
  const [opened, setOpened] = useState(entry?.openedOn ?? '');
  const [expires, setExpires] = useState(entry?.expiresOn ?? '');
  const [fridge, setFridge] = useState(entry?.fridge ?? false);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [more, setMore] = useState(!!entry);
  const s = parseNum(strength), w = parseNum(water);
  const conc = concentrationMgPerMl(s ?? undefined, w ?? undefined);
  const ok = !!pid && s !== null && s > 0 && (water.trim() === '' || (w !== null && w > 0));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const v = { peptideId: pid, strengthMg: s!, waterMl: w ?? undefined, openedOn: opened || undefined, expiresOn: expires || undefined, fridge: fridge || undefined, notes: notes.trim() || undefined };
    if (entry) await updateVial(entry.id, v); else await addVial(v);
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="vial-sheet">
      <div className="sheet__head"><h2 id="vial-sheet-title" className="ui-card__title">{t('pept.sup.sheet')}</h2><CloseButton onClick={onClose} /></div>
      {data.peptides.length > 1 && <Segmented<string> label={t('pept.sheet.peptide')} value={pid} onChange={setPid} options={data.peptides.map((p) => ({ value: p.id, label: peptideName(p, t as never) }))} />}
      <div className="field">
        <label htmlFor={`${uid}-s`} className="field__label">{t('pept.sup.strength')}</label>
        <input id={`${uid}-s`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={strength} onChange={(e) => setStrength(e.target.value)} data-autofocus="" data-testid="vial-strength" />
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="vial-more">{more ? t('pept.sup.less') : t('pept.sup.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor={`${uid}-w`} className="field__label">{t('pept.sup.water')}</label>
            <input id={`${uid}-w`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={water} onChange={(e) => setWater(e.target.value)} data-testid="vial-water" />
            <p className="ui-muted pept-conc" data-testid="vial-conc">{conc !== null ? t('pept.sup.conc', { value: conc.toLocaleString(undefined, { maximumFractionDigits: 3 }) }) : ' '}</p>
          </div>
          <div className="pept-when">
            <label className="field"><span className="field__label">{t('pept.sup.opened')}</span><input type="date" className="ui-input field__input" value={opened} max={dayKey()} onChange={(e) => setOpened(e.target.value)} data-testid="vial-opened" /></label>
            <label className="field"><span className="field__label">{t('pept.sup.expires')}</span><input type="date" className="ui-input field__input" value={expires} onChange={(e) => setExpires(e.target.value)} data-testid="vial-expires" /></label>
          </div>
          <SwitchRow label={t('pept.sup.fridge')} on={fridge} onToggle={() => setFridge(!fridge)} testId="vial-fridge" />
          <div className="field"><label htmlFor={`${uid}-n`} className="field__label">{t('pept.sup.notes')}</label>
            <textarea id={`${uid}-n`} className="ui-input field__input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="vial-notes" /></div>
          {entry && <SwitchRow label={t('pept.sup.mark')} on={!!entry.finishedOn} onToggle={() => void updateVial(entry.id, { finishedOn: entry.finishedOn ? undefined : dayKey() }).then(onClose)} testId="vial-finished" />}
        </div>
      )}
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeVial(entry.id); }} data-testid="vial-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="vial-save">{t('pept.sheet.save')}</Button>
      </div>
    </form>
  );
}
