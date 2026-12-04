import i18n from '../../i18n';
import type { DateKey, HomeReading } from '../../lib/db/entities.ts';
import type { HealthEntry, HistoryRecord, StoolEntry, IllnessEntry, SymptomEntry, VisitItem } from '../../lib/db/health-entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { emitLogChange, logCreate, logRemove, logUpdate, useToast } from '../../lib/log';
import { endPatch, recentStool } from '../../lib/symptoms.ts';
import { allergyNames, moveProfileAllergies } from '../../lib/medicalHistory.ts';
import { useProfile } from '../setup/profileStore.ts';
import { dayKey } from '../water/water.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
export const nowTime = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
type New<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>;

/* ---- symptoms ---- */
export const addSymptom = (d: New<SymptomEntry>) => logCreate('healthLog', d as never, t('tracker.sx.saved'));
export const updateHealth = (id: string, patch: Partial<HealthEntry>, msg = t('tracker.sx.saved')) => logUpdate('healthLog', id, patch as never, msg);
export const endSymptom = (e: SymptomEntry) => updateHealth(e.id, endPatch(dayKey(), nowTime()), t('tracker.sx.ended'));
export const removeHealth = (e: HealthEntry, msg: string) => logRemove('healthLog', e.id, msg);

/* ---- sick days (the temperature is a home reading) ---- */
interface IllnessDraft { type: string; date: DateKey; time: string; temp?: number; note?: string }
export async function saveIllness(d: IllnessDraft, existing?: IllnessEntry): Promise<void> {
  let readingId = existing?.readingId;
  if (d.temp) {
    const r = readingId ? (await repos.homeReadings.get(readingId)) as HomeReading | undefined : undefined;
    if (r && !r.deletedAt) await logUpdate('homeReadings', r.id, { value: d.temp }, undefined);
    else readingId = (await logCreate('homeReadings', { kind: 'temp', date: d.date, time: d.time, value: d.temp } as never, undefined))?.id;
  }
  const data = { type: d.type, date: d.date, time: d.time, ...(readingId ? { readingId } : {}), ...(d.note ? { note: d.note } : {}) };
  if (existing) await logUpdate('healthLog', existing.id, data as never, t('tracker.ill.saved'));
  else await logCreate('healthLog', { kind: 'illness', ...data } as never, t('tracker.ill.saved'));
}
export const endIllness = (e: IllnessEntry) => updateHealth(e.id, { end: dayKey() } as never, t('tracker.ill.ended'));

/* ---- digestion: each bowel movement is its own row with its time; "None today" is a marker row ---- */
export const logStool = (date: DateKey = dayKey(), time = nowTime()) =>
  logCreate('healthLog', { kind: 'stool', date, time } as never, t('tracker.dig.logged'));
/** One movement now. Tapping a type later SETS it on that entry (never adds one). */
export const setStool = (id: string, patch: Partial<StoolEntry>) => updateHealth(id, patch as never, t('tracker.dig.saved'));
/** Search quick action: logs one now, unless one was logged in the last 3 minutes: then the Gut tab asks "Log another one?". */
export async function quickStool(): Promise<'logged' | 'confirm'> {
  const all = (await repos.healthLog.all()) as HealthEntry[];
  if (recentStool(all.filter((e) => !e.deletedAt), Date.now())) return 'confirm';
  await logStool();
  return 'logged';
}
export const logBloating = (date: DateKey = dayKey(), time = nowTime()) => logCreate('healthLog', { kind: 'bloating', date, time } as never, t('tracker.dig.loggedBloat'));
export async function setNoneToday(on: boolean, current?: HealthEntry, date: DateKey = dayKey()): Promise<void> {
  if (on) await logCreate('healthLog', { kind: 'stoolNone', date, time: nowTime() } as never, t('tracker.dig.loggedNone'));
  else if (current) await logRemove('healthLog', current.id, t('tracker.dig.removed'));
}

/* ---- my history ---- */
const mirrorAllergies = async () => {
  const all = (await repos.medicalHistory.all()) as HistoryRecord[];
  await useProfile.getState().save({ allergies: allergyNames(all) });
};
export async function saveRecord(d: New<HistoryRecord>, existing?: HistoryRecord): Promise<void> {
  const clean = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined && v !== '')) as New<HistoryRecord>;
  if (existing) await logUpdate('medicalHistory', existing.id, { reaction: undefined, severity: undefined, when: undefined, startWhen: undefined, relative: undefined, note: undefined, ...clean } as never, t('tracker.h.saved'));
  else await logCreate('medicalHistory', clean as never, t('tracker.h.saved'));
  if (d.kind === 'allergy') await mirrorAllergies().catch(() => undefined);
}
export async function removeRecord(r: HistoryRecord): Promise<void> {
  await logRemove('medicalHistory', r.id, t('tracker.h.removed', { name: r.name }));
  if (r.kind === 'allergy') await mirrorAllergies().catch(() => undefined);
}
/** The old profile allergy list becomes allergy records once (the profile keeps the names, mirrored, for the food filters). */
export async function migrateProfileAllergies(profileAllergies: readonly string[], _shown?: readonly HistoryRecord[]): Promise<void> {
  try { if (await moveProfileAllergies(profileAllergies)) emitLogChange('medicalHistory'); } catch { useToast.getState().show(t('log.error')); }
}

/* ---- visit prep ---- */
export const addQuestion = (text: string) => logCreate('visitPrep', { kind: 'question', text: text.trim(), date: dayKey() } as never, t('tracker.q.saved'));
export const setAnswered = (id: string, answered: boolean) => logUpdate('visitPrep', id, { answered } as never, undefined);
export const removeVisitItem = (x: VisitItem) => logRemove('visitPrep', x.id, t(x.kind === 'question' ? 'tracker.q.removed' : 'tracker.q.visitRemoved'));
export const addVisit = (date: DateKey, notes: string, doctor?: string) => logCreate('visitPrep', { kind: 'visit', date, notes: notes.trim(), ...(doctor?.trim() ? { doctor: doctor.trim() } : {}) } as never, t('tracker.q.visitSaved'));
