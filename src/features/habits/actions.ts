import i18n from '../../i18n';
import type { DateKey } from '../../lib/db/entities.ts';
import type { HabitEntry, HabitKind } from '../../lib/db/habit-entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { CATEGORY, defaultDraft, type HabitDraft } from '../../lib/habits.ts';
import { emitLogChange, logCreate, logRemove, logUpdate, useToast } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
export const nowTime = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const kindName = (k: HabitKind) => t(`habits.kind.${k}`);

/** One tap: logs the kind now with the smart defaults (the last choice, else the plain default). Every tap is its own row. */
export function quickLog(kind: HabitKind, history: readonly HabitEntry[], date: DateKey = dayKey()): Promise<HabitEntry | undefined> {
  return addHabit({ ...defaultDraft(kind, history) }, date, nowTime());
}
export const addHabit = (d: HabitDraft, date: DateKey, time: string) =>
  logCreate('habitLog', { ...d, date, time, category: CATEGORY[d.kind] } as Omit<HabitEntry, 'id' | 'createdAt' | 'updatedAt'>, t('habits.logged', { name: kindName(d.kind) }));
export const updateHabit = (id: string, patch: Partial<HabitEntry>) => logUpdate('habitLog', id, patch, t('habits.saved'));
export const removeHabit = (h: HabitEntry) => logRemove('habitLog', h.id, t('habits.removed', { name: kindName(h.kind) }));

/** Day tags: one row per tag per day (id `tag:<date>:<tag>`), so two devices never overwrite each other. Applies the difference in one go. */
export async function setTags(date: DateKey, tags: readonly string[], current: readonly HabitEntry[]): Promise<void> {
  try {
    const have = new Map(current.filter((h) => h.kind === 'tag' && h.date === date && h.sub).map((h) => [h.sub!, h]));
    for (const [sub, h] of have) if (!tags.includes(sub)) await repos.habitLog.remove(h.id);
    for (const sub of tags) if (!have.has(sub)) await repos.habitLog.put({ id: `tag:${date}:${sub}`, date, time: nowTime(), kind: 'tag', category: 'general', sub });
    emitLogChange('habitLog');
  } catch { useToast.getState().show(t('log.error')); }
}
