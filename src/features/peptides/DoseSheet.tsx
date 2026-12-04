import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, RemoveButton, Segmented, TimeField } from '../../components/ui';
import type { DoseRec, InjectionSite, PeptideRec } from '../../lib/db/peptide-entities.ts';
import { activeVial, drawVolume, lastMg, nextSite, peptideName } from '../../lib/peptides.ts';
import { parseNum } from '../../lib/readings.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { addDose, nowTime, removeDose, updateDose } from './actions.ts';
import type { Peptides } from './data.ts';
import { tickScheduled } from './schedule.ts';
import { SOURCES } from './guide.ts';
import { SitePicker } from './SitePicker.tsx';
import './strings.ts';
import './peptides.css';

const FDA_ALERT = SOURCES.find((s) => s.n === 18)!.url; // FDA alert: dosing errors with compounded injectable semaglutide
interface Props { open: boolean; onClose: () => void; data: Peptides; entry?: DoseRec; peptideId?: string; defaultDate?: string }

/** One sheet for a dose: day and time (now), mg (her last dose), the place on the body (the next one in the rotation is already chosen). Save is the second tap. */
export function DoseSheet({ open, onClose, data, entry, peptideId, defaultDate }: Props) {
  return <Sheet open={open} onClose={onClose} labelledBy="dose-sheet-title"><Form key={entry?.id ?? peptideId ?? defaultDate ?? 'new'} onClose={onClose} data={data} entry={entry} peptideId={peptideId} defaultDate={defaultDate} /></Sheet>;
}

function Form({ onClose, data, entry, peptideId, defaultDate }: Omit<Props, 'open'>) {
  const { t, i18n } = useTranslation();
  const f = (x: number) => x.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: 3 });
  const uid = useId();
  const [pid, setPid] = useState(entry?.peptideId ?? peptideId ?? data.peptides[0]?.id ?? '');
  const recent = useMemo(() => data.doses.filter((d) => d.peptideId === pid && d.id !== entry?.id).map((d) => d.site), [data.doses, pid, entry]);
  const suggested = nextSite(recent);
  const [site, setSite] = useState<InjectionSite>(entry?.site ?? suggested);
  const startMg = (id: string) => { const p = data.peptides.find((x) => x.id === id); return (p && data.planned(p)) ?? lastMg(data.doses, id); };
  const [mg, setMg] = useState(() => { const m = entry?.mg ?? startMg(pid); return m ? String(m) : ''; });
  const [date, setDate] = useState(entry?.date ?? defaultDate ?? dayKey());
  const [time, setTime] = useState(entry?.time ?? nowTime());
  const pickPeptide = (id: string) => {
    setPid(id);
    if (!entry) { const m = startMg(id); setMg(m ? String(m) : ''); setSite(nextSite(data.doses.filter((d) => d.peptideId === id).map((d) => d.site))); }
  };
  const n = parseNum(mg);
  const vial = activeVial(data.vials, pid);
  const vol = vial && n ? drawVolume(n, vial.strengthMg, vial.waterMl) : null;
  const ok = !!pid && n !== null && n > 0 && n <= 100;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const d = { peptideId: pid, date, time, mg: n!, site };
    if (entry) await updateDose(entry.id, d);
    else { await addDose(d, data.vials); const p = data.peptides.find((x) => x.id === pid); if (p) await tickScheduled(data.item(p), date); }
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="dose-sheet">
      <div className="sheet__head">
        <h2 id="dose-sheet-title" className="ui-card__title">{t(entry ? 'pept.sheet.editDose' : 'pept.sheet.dose')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {data.peptides.length > 1 && (
        <Segmented<string> label={t('pept.sheet.peptide')} value={pid} onChange={pickPeptide} options={data.peptides.map((p: PeptideRec) => ({ value: p.id, label: peptideName(p, t as never) }))} />
      )}
      <div className="field">
        <label htmlFor={`${uid}-mg`} className="field__label">{t('pept.sheet.mg')}</label>
        <input id={`${uid}-mg`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={mg} onChange={(e) => setMg(e.target.value)} data-testid="dose-mg" />
      </div>
      {vial && (
        <div className="pept-volbox" data-testid="dose-volume" data-warn={vol?.note ? vol.note : undefined}>
          <p className="ui-muted pept-vol">{vol?.ml != null ? t('pept.vol.line', { mg: f(n!), ml: f(vol.ml), units: f(vol.units!), conc: f(vol.concentration!) }) : vol?.note === 'noWater' ? t('pept.vol.noWater') : '\u00a0'}</p>
          <p className="ui-muted pept-vol__check" data-testid="dose-volume-check">{t('pept.vol.check')} <a href={FDA_ALERT} target="_blank" rel="noopener noreferrer">{t('pept.vol.fda')}</a></p>
          <p className="pept-vol__warn" role="status">{vol?.note && vol.note !== 'noWater' ? t(`pept.vol.${vol.note}`) : ''}</p>
        </div>
      )}
      <div className="field">
        <span className="field__label">{t('pept.sheet.site')}</span>
        <SitePicker value={site} onChange={setSite} suggested={suggested} />
      </div>
      <div className="pept-when">
        <label className="field"><span className="field__label">{t('pept.sheet.day')}</span>
          <input type="date" className="ui-input field__input" value={date} max={dayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid="dose-date" /></label>
        <div className="field"><label htmlFor={`${uid}-t`} className="field__label">{t('pept.sheet.time')}</label><TimeField id={`${uid}-t`} value={time} onChange={setTime} testId="dose-time" /></div>
      </div>
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeDose(entry.id); }} data-testid="dose-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="dose-save">{t('pept.sheet.save')}</Button>
      </div>
    </form>
  );
}
