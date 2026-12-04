import i18n from '../../i18n';
import { emitLogChange, logRemove, logService, logUpdate, useToast, type UndoHandle } from '../../lib/log';
import type { DateKey } from '../../lib/db/entities.ts';
import type { Bleeding, GumChip, TeethProduct, TeethSlot, TeethStep } from '../../lib/db/teeth-entities.ts';
import { OPTIONAL, slotDone, skippedOn, tickKey, tickedOn, type SkipRow, type Tick } from '../../lib/teeth.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { buyAgainOf } from '../products/actions.ts';
import type { TickRow } from './data.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const svc = () => logService('teethLog');

/* ---------- shelf ---------- */
export type ProductInput = Omit<TeethProduct, 'id' | 'createdAt' | 'updatedAt'>;
export const removeProduct = (p: TeethProduct) => logRemove('teethShelf', p.id, t('teeth.removed', { name: p.name }));
export const saveProduct = (p: TeethProduct, patch: Partial<TeethProduct>) => logUpdate('teethShelf', p.id, patch, t('teeth.saved'));
/** The Undo of several changes at once: undone together or not at all. */
const allUndo = (hs: UndoHandle[]): UndoHandle => ({ expiresAt: Math.min(...hs.map((h) => h.expiresAt)), undo: async () => (await Promise.all(hs.map((h) => h.undo()))).every(Boolean) });
/**
 * "New one today" on any shelf product: a replacement event with its time in teethLog (kept as history, never overwritten), the product's start becomes today
 * (an exact day, a rougher `startWhen` is cleared) and a done item in the Calendar. One Undo toast reverses all three.
 */
export async function newOneToday(p: TeethProduct): Promise<void> {
  try {
    const date = dayKeyOf(), at = new Date().toISOString();
    const ev = await svc().create({ id: `replace:${at}:${Math.random().toString(36).slice(2, 6)}`, kind: 'replace', date, at, productId: p.id, productType: p.type, name: p.name } as never);
    const up = await logService('teethShelf').update(p.id, { openedOn: date, startWhen: undefined } as never);
    const cal = await logService('calendarItems').create({ id: `teeth-new:${date}:${p.id}:${Date.now().toString(36)}`, title: t('teeth.cal.new', { name: p.name }), type: 'custom', recurrence: { kind: 'once', startDate: date }, status: 'done' } as never);
    useToast.getState().show(t('teeth.newDone', { name: p.name }), allUndo([ev.undo, up.undo, cal.undo]));
  } catch { fail(); }
}
/** The search action "New toothbrush": the newest brush on the shelf gets "New one today"; with no brush yet one is put on the shelf as new today. */
export async function newToothbrush(): Promise<void> {
  try {
    const brushes = (await logService('teethShelf').list()).filter((x) => x.type === 'brush' && !x.ranOutAt).sort((a, b) => (b.openedOn ?? b.createdAt).localeCompare(a.openedOn ?? a.createdAt));
    if (brushes[0]) { await newOneToday(brushes[0]); return; }
    const made = await logService('teethShelf').create({ name: t('teeth.step.brush.name'), type: 'brush' } as never);
    await newOneToday(made.record);
  } catch { fail(); }
}
export const buyAgain = (p: TeethProduct) => buyAgainOf('teeth', p.name, p.type, p.info);

/* ---------- the routine (one record per slot; absent = the default) ---------- */
export async function saveRoutine(slot: TeethSlot, steps: TeethStep[], products?: Partial<Record<TeethStep, string>>): Promise<void> {
  try {
    const id = `routine:${slot}`;
    const cur = await svc().repo.get(id);
    await svc().repo.put({ ...cur, id, kind: 'routine', slot, steps, products: products ?? cur?.products } as never);
    emitLogChange('teethLog');
  } catch { fail(); }
}

/* ---------- ticks: one record per tap, with its time. Never overwritten; an untick removes that one record. ---------- */
const calId = (date: DateKey, slot: TeethSlot) => `teeth:${date}:${slot}`;
/** A finished slot is a done item in the Calendar (one source of truth for the history there); an unticked one removes it again. */
async function syncCalendar(date: DateKey, slot: TeethSlot, done: boolean): Promise<void> {
  const cal = logService('calendarItems');
  const have = await cal.get(calId(date, slot));
  if (done && !have) await cal.create({ id: calId(date, slot), title: t(`teeth.cal.${slot}`), type: 'custom', recurrence: { kind: 'once', startDate: date }, status: 'done' } as never);
  else if (!done && have) await cal.remove(have.id);
}
const skipId = (date: DateKey, slot: TeethSlot, step: TeethStep) => `skipstep:${date}:${slot}:${step}`;
/** The steps she left out on purpose on `date` (read from the log, so a tap never works from a stale list). */
async function skipsOn(date: DateKey): Promise<SkipRow[]> {
  return (await svc().list(date)).filter((e) => e.kind === 'skipstep' && e.date && e.step && e.slot).map((e) => ({ date: e.date!, slot: e.slot!, step: e.step! }));
}
const slotIsDone = async (date: DateKey, slot: TeethSlot, slotSteps: readonly TeethStep[], ticks: readonly Tick[]) => slotDone(slotSteps, tickedOn(ticks, date), slot, skippedOn(await skipsOn(date), date));
/** "Skip today" on a step (or take the skip back): she left it out on purpose, so it is neither done nor missed and the slot can still be finished. */
export async function skipStep(date: DateKey, slot: TeethSlot, step: TeethStep, ticks: readonly TickRow[], slotSteps: readonly TeethStep[]): Promise<void> {
  try {
    const id = skipId(date, slot, step);
    let next: Tick[] = [...ticks];
    if (await svc().get(id)) await svc().remove(id);
    else {
      for (const m of ticks.filter((x) => x.date === date && x.slot === slot && x.step === step)) await svc().remove(m.id);
      next = ticks.filter((x) => !(x.date === date && x.slot === slot && x.step === step));
      await svc().create({ id, kind: 'skipstep', date, slot, step } as never);
    }
    await syncCalendar(date, slot, await slotIsDone(date, slot, slotSteps, next));
  } catch { fail(); }
}
/** Tap a step: tick it now (with the time), or remove the tick again. `after` = the step list of the slot, to keep the Calendar item in line. */
export async function tapStep(date: DateKey, slot: TeethSlot, step: TeethStep, ticks: readonly TickRow[], slotSteps: readonly TeethStep[], seconds?: number): Promise<void> {
  try {
    const mine = ticks.filter((x) => x.date === date && x.slot === slot && x.step === step);
    let next: Tick[] = ticks.filter((x) => !mine.includes(x as TickRow));
    if (mine.length) { for (const m of mine) await svc().remove(m.id); }
    else {
      if (await svc().get(skipId(date, slot, step))) await svc().remove(skipId(date, slot, step)); // ticking takes a skip back
      const at = date === dayKeyOf() ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString(); // a past day is ticked afterwards: noon stands for "that day"
      await svc().create({ id: `tick:${at}:${Math.random().toString(36).slice(2, 6)}`, kind: 'tick', date, at, step, slot, ...(seconds ? { seconds } : {}) } as never);
      next = [...next, { date, at, step, slot }];
    }
    await syncCalendar(date, slot, await slotIsDone(date, slot, slotSteps, next));
  } catch { fail(); }
}
/** The timer ran to the end: the brush step is ticked with the seconds (a tick that is already there only gains the seconds). */
export async function brushDone(date: DateKey, slot: TeethSlot, ticks: readonly TickRow[], slotSteps: readonly TeethStep[], seconds: number): Promise<void> {
  const have = ticks.find((x) => x.date === date && x.slot === slot && x.step === 'brush');
  if (have) { try { await svc().update(have.id, { seconds } as never); } catch { fail(); } return; }
  await tapStep(date, slot, 'brush', ticks, slotSteps, seconds);
}
/** The Today row: one tap ticks every required step of the slot (each with its own time); a second tap takes those ticks off again. */
export async function tapSlot(date: DateKey, slot: TeethSlot, ticks: readonly TickRow[], slotSteps: readonly TeethStep[]): Promise<void> {
  try {
    const left = skippedOn(await skipsOn(date), date);
    const req = slotSteps.filter((s) => !OPTIONAL.includes(s) && !left.has(tickKey(slot, s)));
    const have = (s: TeethStep) => ticks.filter((x) => x.date === date && x.slot === slot && x.step === s);
    const all = req.length > 0 && req.every((s) => have(s).length);
    let next: Tick[] = [...ticks];
    for (const s of req) {
      if (all) { for (const m of have(s)) await svc().remove(m.id); next = next.filter((x) => !(x.date === date && x.slot === slot && x.step === s)); }
      else if (!have(s).length) { const at = new Date().toISOString(); await svc().create({ id: `tick:${at}:${s}`, kind: 'tick', date, at, step: s, slot } as never); next.push({ date, at, step: s, slot }); }
    }
    await syncCalendar(date, slot, await slotIsDone(date, slot, slotSteps, next));
  } catch { fail(); }
}
export { tickKey };

/* ---------- gums ---------- */
/** How much the gums bled at a brushing or interdental step: stored with that step's own tick (tap the same answer again to take it back to unknown). */
export async function setBleeding(tickId: string, bleeding: Bleeding | undefined): Promise<void> {
  try { await svc().update(tickId, { bleeding } as never); } catch { fail(); }
}
/** The optional evening chips (swollen, tender, bad taste or breath, sensitive): one record per day, removed when none is left. */
export async function setGum(date: DateKey, chips: GumChip[]): Promise<void> {
  try {
    const id = `gum:${date}`;
    const cur = await svc().repo.get(id);
    if (!chips.length) { if (cur) await svc().remove(id); return; }
    await svc().repo.put({ ...cur, id, kind: 'gum', date, chips } as never);
    emitLogChange('teethLog');
  } catch { fail(); }
}
