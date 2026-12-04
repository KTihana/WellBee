import i18n from '../../i18n';
import type { GlucoseContext, HomeReading } from '../../lib/db/entities.ts';
import { SIMPLE, isSimple, type ReadingKind, type SimpleKind } from '../../lib/readings.ts';
import { logCreate, logRemove, logUpdate } from '../../lib/log';
import './readingStrings.ts';
import '../health/strings.ts';

const num = (n: number) => n.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: 1 });
export const nowTime = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const bpText = (r: Pick<HomeReading, 'sys' | 'dia'>) => `${r.sys}/${r.dia}`;
export const readingName = (kind: ReadingKind, resting = false) => (kind === 'pulse' && resting ? i18n.t('tracker.resting.card') : i18n.t(`readings.kind.${kind}`));

export type ReadingData = { date: string; time: string; kind: 'bp'; sys: number; dia: number; pulse?: number } | { date: string; time: string; kind: 'glucose'; mmol: number; context: GlucoseContext } | { date: string; time: string; kind: SimpleKind; value: number; resting?: boolean };

/** Save a new reading, or the edits of one; the toast has Undo. */
export async function saveReading(data: ReadingData, existing?: HomeReading): Promise<boolean> {
  const value = data.kind === 'bp' ? `${data.sys}/${data.dia} mmHg` : data.kind === 'glucose' ? `${num(data.mmol)} mmol/L` : `${num(data.value)} ${SIMPLE[data.kind].unit}`;
  const msg = i18n.t('readings.saved', { name: readingName(data.kind), value });
  if (existing) return logUpdate('homeReadings', existing.id, { ...data, ...(data.kind === 'bp' ? { pulse: data.pulse } : {}), ...(data.kind === 'pulse' ? { resting: data.resting || undefined } : {}) } as Partial<HomeReading>, msg);
  return !!(await logCreate('homeReadings', data as never, msg));
}

/** Remove one reading (Undo brings it back). */
export const removeReading = (r: HomeReading) => logRemove('homeReadings', r.id, i18n.t('readings.removed', { name: readingName(r.kind) }));

export { isSimple };
