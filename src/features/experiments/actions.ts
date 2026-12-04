import i18n from '../../i18n';
import type { DateKey } from '../../lib/db/entities.ts';
import type { ExperimentMetric, ExperimentPreset, ExperimentRec } from '../../lib/db/goal-entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { tickId } from '../../lib/experiments.ts';
import { emitLogChange, logCreate, logRemove, logUpdate, useToast } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
export const nameOf = (e: Pick<ExperimentRec, 'preset' | 'title'>): string => (e.preset === 'custom' || !e.preset ? e.title || t('exp.preset.custom') : t(`exp.preset.${e.preset}`));

export interface ExperimentInput { preset: ExperimentPreset; title?: string; weeks: number; watch: ExperimentMetric[] }
/** Starts today. The baseline needs nothing: it is read from the logs she already has. */
export const startExperiment = (x: ExperimentInput, today: DateKey = dayKey()) =>
  logCreate('experiments', { kind: 'experiment', ...x, title: x.title?.trim() || undefined, startDate: today }, t('exp.started', { name: nameOf(x) }));
export const saveExperiment = (id: string, x: Partial<ExperimentInput>) => logUpdate('experiments', id, x, t('exp.saved'));
/** Finish now: the last day counts as today and the result shows right away. */
export const stopExperiment = (id: string, today: DateKey = dayKey()) => logUpdate('experiments', id, { stoppedOn: today }, t('exp.saved'));
export const removeExperiment = (e: ExperimentRec) => logRemove('experiments', e.id, t('exp.removed', { name: nameOf(e) }));

/** One tap: did it today (tap again takes it back). One record per day, so two devices never overwrite each other. */
export async function toggleTick(expId: string, date: DateKey = dayKey()): Promise<void> {
  try {
    const id = tickId(expId, date);
    if (await repos.experiments.get(id)) await repos.experiments.remove(id);
    else await repos.experiments.put({ id, kind: 'tick', expId, date } as never);
    emitLogChange('experiments');
  } catch { useToast.getState().show(t('log.error')); }
}
