import i18n from '../../i18n';
import type { DateKey, PracticeSession } from '../../lib/db/entities.ts';
import { logCreate, logRemove, logService } from '../../lib/log';
import type { PracticeKind } from '../../lib/mind/practice.ts';
import { joinToastUndo } from '../calendar/checkupSync.ts';
import { dayKey, timeKey } from '../water/water.ts';
import './practiceStrings.ts';

export const fmtLen = (sec: number): string => (sec >= 60 ? i18n.t('practice.min', { n: Math.round(sec / 60) }) : i18n.t('practice.sec', { n: Math.round(sec) }));
/** Exact length for the duration stepper: 45 s, 1 min, 1 min 30 s, 12 min. */
export const fmtExact = (sec: number): string => (sec < 60 ? i18n.t('practice.sec', { n: sec }) : sec % 60 === 0 ? i18n.t('practice.min', { n: sec / 60 }) : `${i18n.t('practice.min', { n: Math.floor(sec / 60) })} ${i18n.t('practice.sec', { n: sec % 60 })}`);
const what = (k: PracticeKind) => i18n.t(`practice.${k}.title`);

/** Log one session with its real time, an Undo toast, and a done item in the Calendar (the same Undo takes both back). */
export async function logSession(kind: PracticeKind, s: { seconds: number; plannedSec?: number; type?: string; source: 'timer' | 'manual'; date?: DateKey; time?: string }): Promise<PracticeSession | undefined> {
  const date = s.date ?? dayKey(), time = s.time ?? timeKey();
  const rec = await logCreate('practiceLog', { kind, date, time, seconds: Math.round(s.seconds), ...(s.plannedSec ? { plannedSec: s.plannedSec } : {}), ...(s.type ? { type: s.type } : {}), source: s.source }, i18n.t('practice.loggedToast', { what: what(kind), len: fmtLen(s.seconds) }));
  if (!rec) return undefined;
  try {
    const r = await logService('calendarItems').create({ title: `${i18n.t(`practice.${kind}.calendar`)} · ${fmtLen(s.seconds)}`, type: 'custom', time, durationMin: Math.max(1, Math.round(s.seconds / 60)), recurrence: { kind: 'once', startDate: date }, status: 'done', sessionId: rec.id });
    joinToastUndo(r.undo);
  } catch { /* the session is saved; the calendar item is a bonus */ }
  return rec;
}

/** Remove a session and its Calendar item with one Undo. */
export async function removeSession(s: PracticeSession): Promise<void> {
  let side = null;
  try {
    const items = await logService('calendarItems').list();
    const mine = items.find((i) => i.sessionId === s.id && !i.deletedAt);
    if (mine) side = (await logService('calendarItems').remove(mine.id)).undo;
  } catch { /* nothing on the calendar */ }
  await logRemove('practiceLog', s.id, i18n.t('practice.removed'));
  joinToastUndo(side);
}
