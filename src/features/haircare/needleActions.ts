import i18n from '../../i18n';
import type { DateKey } from '../../lib/db/entities.ts';
import { emitLogChange, logCreate, logRemove, logService, useToast } from '../../lib/log';
import { nextScalp, SCALP_DEPTHS, SCALP_PREFIX, scalpCalId, scalpPausedThrough, scalpSessionsOf, scalpWeeksOf } from '../../lib/hair/scalpNeedling.ts';
import type { NeedleApi } from '../skincare/needleApi.ts';
import './needleStrings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const sessionRec = async (id: string) => { const cur = await logService('hairLog').repo.get(id); return cur && !cur.deletedAt && cur.kind === 'needling' ? cur : undefined; };

/** Keeps the calendar item of the next scalp session true to the sessions (moves it, takes it off; never puts a new one: that is the toggle's job). Quiet and safe to repeat. */
export async function syncNextScalp(): Promise<void> {
  try {
    const cal = logService('calendarItems');
    const mine = (await cal.list()).filter((i) => i.id.startsWith(SCALP_PREFIX) && !i.deletedAt);
    if (!mine.length) return;
    const nn = nextScalp(scalpSessionsOf(await logService('hairLog').list()));
    for (const it of mine) {
      if (!nn || it.id !== scalpCalId(nn.last.id)) await cal.remove(it.id);
      else if (it.recurrence.startDate !== nn.due) await cal.update(it.id, { recurrence: { ...it.recurrence, startDate: nn.due } } as never);
    }
    emitLogChange('calendarItems');
  } catch { /* the toggle still shows what is on the Calendar */ }
}
export const logScalpSession = async (date: DateKey, depth?: number, setting?: 'home' | 'clinic') => {
  await logCreate('hairLog', { kind: 'needling', date, ...(depth ? { depth } : {}), ...(setting ? { setting } : {}) } as never, t('hair.needle.logged'));
  await syncNextScalp();
};
export const removeScalpSession = async (id: string) => { await logRemove('hairLog', id, t('hair.needle.removed')); await syncNextScalp(); };
export async function updateScalpSession(id: string, patch: { date?: DateKey; depth?: number | null; setting?: 'home' | 'clinic' | null }): Promise<void> {
  try {
    const cur = await sessionRec(id);
    if (!cur) return;
    const next: Record<string, unknown> = { ...cur };
    if (patch.date) next.date = patch.date;
    for (const k of ['depth', 'setting'] as const) if (k in patch) { if (patch[k]) next[k] = patch[k]; else delete next[k]; }
    await logService('hairLog').update(id, next as never); emitLogChange('hairLog');
    await syncNextScalp();
  } catch { fail(); }
}
export async function setScalpWeeks(id: string, weeks: number): Promise<void> {
  try {
    if (!(await sessionRec(id))) return;
    await logService('hairLog').update(id, { weeks } as never); emitLogChange('hairLog');
    await syncNextScalp();
  } catch { fail(); }
}
export async function setScalpRedness(id: string, offset: number, level: 'none' | 'mild' | 'red' | 'veryRed' | null): Promise<void> {
  try {
    const cur = await sessionRec(id);
    if (!cur) return;
    const r = { ...(cur.redness ?? {}) } as Record<string, string>;
    if (level) r[String(offset)] = level; else delete r[String(offset)];
    await logService('hairLog').update(id, { redness: r } as never); emitLogChange('hairLog');
  } catch { fail(); }
}

export const scalpNeedleApi: NeedleApi = {
  depths: SCALP_DEPTHS, log: logScalpSession, update: updateScalpSession, remove: removeScalpSession, setWeeks: setScalpWeeks, setRedness: setScalpRedness, sync: syncNextScalp,
  calId: scalpCalId, calTitleKey: 'hair.needle.calTitle', next: nextScalp, weeksOf: scalpWeeksOf, pausedThrough: scalpPausedThrough, settlingKey: 'hair.needle.settling', calmKey: 'hair.needle.calm',
};
