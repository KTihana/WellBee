import i18n from '../../i18n';
import type { DateKey } from '../../lib/db/entities.ts';
import type { CheckRec, DoseRec, EffectKey, EffectLevel, InjectionSite, PeptideRec, VialRec } from '../../lib/db/peptide-entities.ts';
import { emitLogChange, logCreate, logRemove, logService, logUpdate, useToast } from '../../lib/log';
import { activeVial } from '../../lib/peptides.ts';
import { repos } from '../../lib/db/repos.ts';
import type { StartWhen } from '../../lib/approxDate.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
export const nowTime = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/* ---- peptides ---- */
export const addPeptide = (preset: PeptideRec['preset'], name: string, startWhen?: StartWhen, plan?: PeptideRec['plan']) =>
  logCreate('peptideSetup', { kind: 'peptide', preset, name: preset === 'retatrutide' ? 'Retatrutide' : name.trim(), ...(startWhen ? { startWhen } : {}), ...(plan ? { plan } : {}) } as never, t('pept.sheet.savedPeptide'));
export const savePeptide = (p: PeptideRec, name: string, startWhen?: StartWhen, plan?: PeptideRec['plan']) =>
  logUpdate('peptideSetup', p.id, { ...(p.preset === 'custom' ? { name: name.trim() } : {}), startWhen, plan } as never, t('pept.sheet.savedPeptide'));
/** Stopped, not deleted: her doses stay in the history and the report. */
export const stopPeptide = (p: PeptideRec) => logUpdate('peptideSetup', p.id, { stoppedOn: new Date().toISOString().slice(0, 10) } as never, t('pept.sheet.removedPeptide'));

/* ---- doses: one row each, never overwritten by a new dose ---- */
export interface DoseInput { peptideId: string; date: DateKey; time: string; mg: number; site?: InjectionSite }
export async function addDose(d: DoseInput, vials: readonly VialRec[]): Promise<DoseRec | undefined> {
  const vial = activeVial(vials, d.peptideId);
  return logCreate('peptideLog', { kind: 'dose', ...d, ...(vial ? { vialId: vial.id } : {}) } as never, t('pept.sheet.saved')) as Promise<DoseRec | undefined>;
}
export const updateDose = (id: string, d: Partial<DoseInput>) => logUpdate('peptideLog', id, d as never, t('pept.sheet.saved'));
export const removeDose = (id: string) => logRemove('peptideLog', id, t('pept.sheet.removed'));

/* ---- the check after a dose: one row per dose (id check:<doseId>), only the effects she felt ---- */
export async function setEffect(doseId: string, date: DateKey, current: CheckRec | undefined, effect: EffectKey, level: EffectLevel | 'none'): Promise<void> {
  try {
    const effects = { ...(current?.effects ?? {}) };
    if (level === 'none') delete effects[effect]; else effects[effect] = level;
    await repos.peptideLog.put({ ...(current ?? {}), id: current?.id ?? `check:${doseId}`, kind: 'check', doseId, date, effects } as never);
    emitLogChange('peptideLog');
  } catch { useToast.getState().show(t('log.error')); }
}
/** "Nothing to report": an empty check, so the card knows this dose was looked at. */
export const noEffects = (doseId: string, date: DateKey, current?: CheckRec) => setEffect(doseId, date, current, 'nausea', 'none');

/* ---- vials ---- */
export type VialInput = Omit<VialRec, 'id' | 'createdAt' | 'updatedAt' | 'kind'>;
export const addVial = (v: VialInput) => logCreate('peptideSetup', { kind: 'vial', ...v } as never, t('pept.sup.saved'));
export const updateVial = (id: string, v: Partial<VialRec>) => logUpdate('peptideSetup', id, v as never, t('pept.sup.saved'));
export const removeVial = (id: string) => logRemove('peptideSetup', id, t('pept.sup.removed'));
export const peptideSvc = () => logService('peptideSetup');
