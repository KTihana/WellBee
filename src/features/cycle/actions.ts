import i18n from '../../i18n';
import type { CycleDay, DateKey, Period } from '../../lib/db/entities.ts';
import { logCreate, logRemove, logService, logUpdate, useToast } from '../../lib/log';
import { crampsOf, flowAnswerOf, flowPatch, hasFlow, type CrampLevel, type FlowAnswer, type FlowColour } from './dayLevels.ts';
import type { Flow } from './symptoms.ts';
import './strings.ts';

/** Log a period start (Undo toast). Does nothing when that day already starts a period. */
export async function startPeriod(start: DateKey, periods: Period[]): Promise<void> {
  if (periods.some((p) => p.start === start)) return;
  await logCreate('periods', { start }, i18n.t('cycle.toast.started'));
}
export async function endPeriod(p: Period, end: DateKey): Promise<void> {
  await logUpdate('periods', p.id, { end: end < p.start ? p.start : end }, i18n.t('cycle.toast.ended'));
}
export async function removePeriod(p: Period): Promise<void> {
  await logRemove('periods', p.id, i18n.t('cycle.toast.removed'));
}

export interface DayValue { flow?: CycleDay['flow']; flowNone?: true; flowColour?: CycleDay['flowColour']; cramps?: CrampLevel; symptoms: string[] }
let queue: Promise<void> = Promise.resolve();

/**
 * Save one day of the daily log. Every tap saves at once and silently (the control shows the result; tapping again undoes it), but still
 * through the shared log layer, so each change keeps its edit history. Taps are applied one after another on the stored record.
 */
export function saveDay(date: DateKey, change: (cur: DayValue) => DayValue): Promise<void> {
  queue = queue.then(async () => {
    try {
      const svc = logService('cycleDays');
      const cur: CycleDay | undefined = (await svc.list(date))[0];
      const next = change({ flow: cur?.flow, flowNone: cur?.flowNone, flowColour: cur?.flowColour, cramps: cur?.cramps, symptoms: cur?.symptoms ?? [] });
      // only this day's record is touched; fields she never answered are not written
      const answered = { ...(next.flow !== undefined ? { flow: next.flow } : {}), ...(next.flowNone ? { flowNone: true as const } : {}), ...(next.flowColour ? { flowColour: next.flowColour } : {}), ...(next.cramps !== undefined ? { cramps: next.cramps } : {}) };
      if (cur) await svc.update(cur.id, { flow: next.flow, flowNone: next.flowNone, flowColour: next.flowColour, cramps: next.cramps, symptoms: next.symptoms });
      else if (Object.keys(answered).length || next.symptoms.length) await svc.create({ date, symptoms: next.symptoms, ...answered });
    } catch { useToast.getState().show(i18n.t('log.error')); }
  });
  return queue;
}
/** Tap a flow drop: select it, tap again to clear. */
export const toggleFlow = (date: DateKey, flow: Flow) => saveDay(date, (c) => ({ ...c, flow: c.flow === flow ? undefined : flow }));
/** The daily flow question: one tap saves (none / spotting / light / medium / heavy), the same answer again clears it. */
export const setFlowAnswer = (date: DateKey, answer: FlowAnswer) =>
  saveDay(date, (c) => ({ ...c, ...flowPatch(flowAnswerOf(c) === answer ? undefined : answer) }));
/** The optional flow colour (only once there is flow): one tap saves, the same colour again clears it. */
export const setFlowColour = (date: DateKey, colour: FlowColour) =>
  saveDay(date, (c) => (hasFlow(c) ? { ...c, flowColour: c.flowColour === colour ? undefined : colour } : c));
/** The daily cramps question (0 none .. 4 severe): one tap saves, the same level again clears it. An old "cramps" tick is cleared with the level so it cannot come back. */
export const setCramps = (date: DateKey, level: CrampLevel) =>
  saveDay(date, (c) => {
    const same = crampsOf(c) === level;
    return { ...c, cramps: same ? undefined : level, symptoms: c.symptoms.filter((s) => s !== 'cramps') };
  });
export const toggleSymptom = (date: DateKey, key: string) =>
  saveDay(date, (c) => ({ ...c, symptoms: c.symptoms.includes(key) ? c.symptoms.filter((s) => s !== key) : [...c.symptoms, key] }));
