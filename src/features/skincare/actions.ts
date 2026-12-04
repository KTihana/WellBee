import i18n from '../../i18n';
import '../routine/strings.ts';
import '../routine/useStrings.ts';
import { emitLogChange, logCreate, logRemove, logService, logUpdate, useToast, type UndoHandle } from '../../lib/log';
import type { CalendarItem, DateKey, SkinFeel, SkinLogEntry, SkinNight, SkinProduct } from '../../lib/db/entities.ts';
import { swapOverrides, type PlannedNight } from '../../lib/skin/plan.ts';
import type { When } from '../../lib/skin/routine.ts';
import { savedFrom, type SavedRoutine } from '../../lib/skin/suggest.ts';
import { LEVEL_ID, type SkinLevel } from '../../lib/skin/level.ts';
import { moveStep } from '../../lib/skin/move.ts';
import { removedToast } from '../routine/undo.ts';
import { weekdayOf, toggleAll, toggleStep, toggleSkip as toggleSkipTick, tickedIds, finishRoutine as finishTicks, type TickState } from '../../lib/careDays.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import './strings.ts';
import './dayStrings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));

/** Path of the guided routine; keeps the current query (dev `?dnaDemo=1` etc.), adds `lazy=1` for the Lazy version and optional `day`. */
export function routineTo(w: When, lazy: boolean, search: string, day?: DateKey): string {
  const q = new URLSearchParams(search);
  q.delete('dnaDemo'); // demo DNA never rides along in a link
  if (lazy) q.set('lazy', '1'); else q.delete('lazy');
  if (day) q.set('day', day); else q.delete('day');
  const s = q.toString();
  return `/skincare/routine/${w}${s ? `?${s}` : ''}`;
}

/* ---------- the shelf ---------- */
export type ProductInput = Omit<SkinProduct, 'id' | 'createdAt' | 'updatedAt'>;
export const addProduct = (p: ProductInput) => logCreate('skinShelf', p, t('skin.added', { name: p.name }));
export const saveProduct = (p: SkinProduct, patch: Partial<SkinProduct>) => logUpdate('skinShelf', p.id, patch, t('skin.saved'));
export const removeProduct = (p: SkinProduct) => logRemove('skinShelf', p.id, t('skin.removed', { name: p.name }));

/* ---------- routines: the Calendar item behind Morning / Evening ---------- */
export const ITEM_ID: Record<When, string> = { am: 'skin-am', pm: 'skin-pm' };
export const DEFAULT_TIME: Record<When, string> = { am: '08:00', pm: '21:30' };
export const whenOfItem = (id: string): When | null => (id === ITEM_ID.am ? 'am' : id === ITEM_ID.pm ? 'pm' : null);
const titleOf = (w: When) => t(w === 'am' ? 'skin.routines.calTitleAm' : 'skin.routines.calTitlePm');

/**
 * The routine's calendar item (id `skin-am` / `skin-pm`) is the ONE place a tick lives: it is created quietly the first time the routine is ticked
 * or put on the calendar, hidden from the Calendar (`archived`) until she switches "Add to calendar" on. Ticking anywhere writes the same completion.
 */
export async function ensureItem(w: When): Promise<CalendarItem> {
  const svc = logService('calendarItems');
  const cur = await svc.get(ITEM_ID[w]);
  if (cur) return cur;
  const item = { id: ITEM_ID[w], title: titleOf(w), type: 'skincare' as const, time: DEFAULT_TIME[w], recurrence: { kind: 'everyNDays' as const, startDate: dayKeyOf(), interval: 1 }, archived: true };
  // stable id + seed stamp: another device making the same item never beats a real edit; a seed is skipped when the id was ever used (then a real create)
  const seeded = await svc.seed(item);
  if (seeded) return seeded;
  return (await svc.get(ITEM_ID[w])) ?? (await svc.create(item)).record;
}

/** Calendar item titles are stored text: keep them in the app language. */
export async function retitleItems(): Promise<void> {
  const svc = logService('calendarItems');
  for (const w of ['am', 'pm'] as const) {
    const it = await svc.get(ITEM_ID[w]);
    if (it && it.title !== titleOf(w)) await svc.update(it.id, { title: titleOf(w) });
  }
}

export async function setOnCalendar(w: When, on: boolean): Promise<void> {
  try { const it = await ensureItem(w); await logService('calendarItems').update(it.id, { archived: !on }); } catch { fail(); }
}
/** "Use this routine": Morning and Evening go on Today (their Calendar items are switched on), with an Undo toast. Off = the reverse. */
export async function putOnToday(on: boolean): Promise<void> {
  try {
    const svc = logService('calendarItems');
    const prev: { id: string; archived: boolean }[] = [];
    for (const w of ['am', 'pm'] as const) { const it = await ensureItem(w); prev.push({ id: it.id, archived: !!it.archived }); await svc.update(it.id, { archived: !on }); }
    removedToast(t(on ? 'routine.use.addedSkin' : 'routine.use.off'), () => void Promise.all(prev.map((p) => svc.update(p.id, { archived: p.archived }))));
  } catch { fail(); }
}
export async function setRoutineTime(w: When, time: string): Promise<void> {
  try { const it = await ensureItem(w); await logService('calendarItems').update(it.id, { time }); } catch { fail(); }
}

/* ---------- ticks (calendar completions of the routine item) ---------- */
async function rowOn(w: When, date: DateKey) {
  const rows = await logService('calendarCompletions').list(date);
  return rows.find((r) => r.itemId === ITEM_ID[w]);
}

/** One tap on a day: tick, or untick when already ticked. Shows the Undo toast. */
export async function toggleTick(w: When, date: DateKey): Promise<void> {
  try {
    const it = await ensureItem(w);
    const row = await rowOn(w, date);
    const name = t(w === 'am' ? 'skin.routines.am' : 'skin.routines.pm');
    if (row?.status === 'done') { await logRemove('calendarCompletions', row.id, t('skin.routines.unticked', { routine: name })); return; }
    if (row) { await logUpdate('calendarCompletions', row.id, { status: 'done', completedAt: new Date().toISOString() }, t('skin.routines.ticked', { routine: name })); return; }
    await logCreate('calendarCompletions', { itemId: it.id, date, status: 'done', completedAt: new Date().toISOString() }, t('skin.routines.ticked', { routine: name }));
  } catch { fail(); }
}

/** The guided routine finished: tick it for the day (never unticks, no toast: the finish screen says it). */
export async function markDone(w: When, date: DateKey): Promise<void> {
  try {
    const it = await ensureItem(w);
    const row = await rowOn(w, date);
    if (row?.status === 'done') return;
    if (row) await logService('calendarCompletions').update(row.id, { status: 'done', completedAt: new Date().toISOString() });
    else await logService('calendarCompletions').create({ itemId: it.id, date, status: 'done', completedAt: new Date().toISOString() });
  } catch { fail(); }
}

/** The routine is not done any more (a step was unticked): drops the day's completion quietly. */
async function unmarkDone(w: When, date: DateKey): Promise<void> {
  const row = await rowOn(w, date);
  if (row?.status === 'done') await logService('calendarCompletions').remove(row.id);
}

/* ---------- ticks, step by step: the steps ticked on a card are `steps:<date>:<when>`; the routine counts as done when every main step is ticked ---------- */
export const stepsId = (d: DateKey, w: When) => `steps:${d}:${w}`;
async function readTicks(w: When, date: DateKey): Promise<{ stored: string[]; skipped: string[]; complete: boolean }> {
  const rec = await repo().get(stepsId(date, w));
  return { stored: rec?.stepsDone ?? [], skipped: rec?.stepsSkipped ?? [], complete: (await rowOn(w, date))?.status === 'done' };
}
/** What the day looked like when it was ticked: the step names and the night of the plan. */
export interface DaySnap { labels: Record<string, string>; night?: SkinNight }
async function writeTicks(w: When, date: DateKey, before: { complete: boolean }, next: TickState, snap?: DaySnap): Promise<void> {
  const rec = await repo().get(stepsId(date, w));
  if (next.stored.length || next.skipped.length || rec) await repo().put({ ...rec, id: stepsId(date, w), kind: 'steps', date, when: w, stepsDone: next.stored, stepsSkipped: next.skipped.length ? next.skipped : undefined, ...(snap ? { labels: { ...(rec?.labels ?? {}), ...snap.labels }, ...(snap.night ? { night: snap.night } : {}) } : {}) } as never);
  if (next.complete !== before.complete) { if (next.complete) await markDone(w, date); else await unmarkDone(w, date); }
  emitLogChange('skinLog');
}
/** One tap on a step of the card: ticks it in place (or unticks it). `all` = every id on the card. */
export async function tapStep(w: When, date: DateKey, all: readonly string[], id: string, snap?: DaySnap): Promise<void> {
  try { const cur = await readTicks(w, date); await writeTicks(w, date, cur, toggleStep(all, cur.stored, cur.complete, id, cur.skipped), snap); } catch { fail(); }
}
/** "Skip today" on a step (or take the skip back): she chose to leave it out, so it does not count against her and the routine can still be finished. */
export async function skipStep(w: When, date: DateKey, all: readonly string[], id: string, snap?: DaySnap): Promise<void> {
  try { const cur = await readTicks(w, date); await writeTicks(w, date, cur, toggleSkipTick(all, cur.stored, cur.complete, id, cur.skipped), snap); } catch { fail(); }
}
/** "Done all": ticks every step, or clears them when all are ticked. */
export async function tapAll(w: When, date: DateKey, all: readonly string[], snap?: DaySnap): Promise<void> {
  try { const cur = await readTicks(w, date); await writeTicks(w, date, cur, toggleAll(all, cur.stored, cur.complete, cur.skipped), snap); } catch { fail(); }
}
/**
 * The guided routine finished: the steps she did are ticked, the ones she skipped stay skipped (never ticked by finishing), and the routine is finished.
 * Steps she did not touch (a shorter Lazy version) count as done with the finished routine. `all` = every id on the card.
 */
export async function finishGuided(w: When, date: DateKey, all: readonly string[], done: readonly string[], skipped: readonly string[], snap?: DaySnap): Promise<void> {
  try {
    const cur = await readTicks(w, date);
    const next = finishTicks(all, cur.stored, cur.skipped, done, skipped);
    const rec = await repo().get(stepsId(date, w));
    await repo().put({ ...rec, id: stepsId(date, w), kind: 'steps', date, when: w, stepsDone: next.stored, stepsSkipped: next.skipped.length ? next.skipped : undefined, ...(snap ? { labels: { ...(rec?.labels ?? {}), ...snap.labels }, ...(snap.night ? { night: snap.night } : {}) } : {}) } as never);
    if (next.complete) await markDone(w, date);
    emitLogChange('skinLog');
  } catch { fail(); }
}
export { tickedIds };

/* ---------- swapped nights, check-ins ---------- */
const repo = () => logService('skinLog').repo;
export const swapId = (d: DateKey) => `swap:${d}`;
export const checkId = (d: DateKey) => `check:${d}`;

/** Drag a night onto another: both dates get an override (the plan itself is computed). One Undo puts both back. */
export async function swapNights(plan: readonly PlannedNight[], a: DateKey, b: DateKey): Promise<void> {
  const next = swapOverrides(plan, a, b);
  const dates = Object.keys(next);
  if (!dates.length) return;
  try {
    const prev = await Promise.all(dates.map((d) => repo().get(swapId(d))));
    for (const d of dates) await repo().put({ id: swapId(d), kind: 'swap', date: d, night: next[d] } as never);
    emitLogChange('skinLog');
    const expiresAt = Date.now() + 6000;
    let used = false;
    const undo: UndoHandle = { expiresAt, undo: async () => {
      if (used || Date.now() > expiresAt) return false;
      used = true;
      for (let i = 0; i < dates.length; i++) { const p = prev[i]; if (p) await repo().put(p, { keepTimestamps: false }); else await repo().remove(swapId(dates[i])); }
      emitLogChange('skinLog');
      return true;
    } };
    useToast.getState().show(t('skin.week.swapped'), undo);
  } catch { fail(); }
}

/** The skin check-in for a day: one tap sets it, the same tap again clears it. */
export async function setFeel(date: DateKey, feel: SkinFeel | null): Promise<void> {
  try {
    if (feel === null) { if (await repo().get(checkId(date))) await repo().remove(checkId(date)); }
    else await repo().put({ ...(await repo().get(checkId(date))), id: checkId(date), kind: 'check', date, feel } as never);
    emitLogChange('skinLog');
  } catch { fail(); }
}

export type { SkinLogEntry, SkinNight };

/* ---------- her edited routine, skip today ---------- */
export const routineId = (w: When) => `routine:${w}`;
export const skipId = (d: DateKey) => `skip:${d}`;

/** Save her routine (ids in order): instant, no Save button. From then on it is her routine; new shelf products still slot in. */
export async function saveRoutine(w: When, list: SkinProduct[], prev: SavedRoutine | undefined, products: readonly SkinProduct[], days?: Record<string, number[]>): Promise<void> {
  try {
    const rec = savedFrom(list, prev, products, w);
    const d = days ?? rec.days;
    await repo().put({ ...(await repo().get(routineId(w))), id: routineId(w), kind: 'routine', when: w, ...rec, days: d && Object.keys(d).length ? d : undefined } as never);
    emitLogChange('skinLog');
  } catch { fail(); }
}

/** "Back to suggested": drops both edited routines. One Undo puts them back. */
export async function backToSuggested(): Promise<void> {
  try {
    const prev = await Promise.all((['am', 'pm'] as const).map((w) => repo().get(routineId(w))));
    for (const w of ['am', 'pm'] as const) if (prev[w === 'am' ? 0 : 1]) await repo().remove(routineId(w));
    emitLogChange('skinLog');
    const expiresAt = Date.now() + 6000;
    let used = false;
    useToast.getState().show(t('skin.edit.backDone'), { expiresAt, undo: async () => {
      if (used || Date.now() > expiresAt) return false;
      used = true;
      for (const p of prev) if (p) await repo().put(p);
      emitLogChange('skinLog');
      return true;
    } });
  } catch { fail(); }
}

/** Tap a product line in Day view: skip it just that day (or take the skip back). The routine itself is unchanged. */
export async function toggleSkip(date: DateKey, productId: string): Promise<void> {
  try {
    const cur = (await repo().get(skipId(date)))?.skipped ?? [];
    const next = cur.includes(productId) ? cur.filter((x) => x !== productId) : [...cur, productId];
    if (next.length) await repo().put({ ...(await repo().get(skipId(date))), id: skipId(date), kind: 'skip', date, skipped: next } as never);
    else if (await repo().get(skipId(date))) await repo().remove(skipId(date));
    emitLogChange('skinLog');
  } catch { fail(); }
}

/** The days a step happens on (ISO weekdays), or `undefined` for automatic / every day. Saves the routine as hers. */
export function setStepDays(w: When, productId: string, days: number[] | undefined, list: SkinProduct[], prev: SavedRoutine | undefined, products: readonly SkinProduct[]): Promise<void> {
  const d = { ...(prev?.days ?? {}) };
  if (days?.length) d[productId] = days; else delete d[productId];
  return saveRoutine(w, list, prev, products, d);
}

/* ---------- extra routines (a weekly mask, body care): `extra:<id>` ---------- */
export async function addExtra(): Promise<string | undefined> {
  try { const r = await logCreate('skinLog', { kind: 'extra', name: t('routine.editor.newName'), weekdays: [weekdayOf(dayKeyOf())], when: 'pm', ids: [] } as never, t('routine.editor.routineAdded')); return r?.id; } catch { fail(); return undefined; }
}
export async function saveExtra(id: string, patch: Partial<Pick<SkinLogEntry, 'name' | 'weekdays' | 'when' | 'ids'>>): Promise<void> {
  try { await logService('skinLog').repo.put({ ...(await repo().get(id)), id, ...patch } as never); emitLogChange('skinLog'); } catch { fail(); }
}
export const removeExtra = (id: string) => logRemove('skinLog', id, t('routine.editor.routineRemoved'));

/** Body / lips / hands: one tap ticks an add-on for the day in place (stored as `addon:<date>`). */
export async function tapAddon(date: DateKey, productId: string): Promise<void> {
  try {
    const id = `addon:${date}`;
    const rec = await repo().get(id);
    const cur = rec?.stepsDone ?? [];
    const next = cur.includes(productId) ? cur.filter((x) => x !== productId) : [...cur, productId];
    await repo().put({ ...rec, id, kind: 'steps', date, stepsDone: next } as never);
    emitLogChange('skinLog');
  } catch { fail(); }
}

/**
 * Drag a step into the other routine (or reorder it in its own): the product's Use becomes that time of day (the product sheet's own setting), both lists are saved,
 * one Undo puts the Use and both lists back. Nothing is blocked; a clash is only shown on the row.
 */
export async function moveStepTo(skin: { products: readonly SkinProduct[]; saved: { am?: SavedRoutine; pm?: SavedRoutine } }, lists: Record<When, SkinProduct[]>, id: string, from: When, to: When, index: number): Promise<void> {
  const m = moveStep(lists, id, from, to, index);
  const p = lists[from].find((x) => x.id === id);
  if (!m || !p) return;
  try {
    const prev = await Promise.all((['am', 'pm'] as const).map((w) => repo().get(routineId(w))));
    const prevUse = skin.products.find((x) => x.id === id)?.use; // the stored Use (Experienced reads azelaic as Morning without storing it)
    const targetUse: 'am' | 'pm' | 'both' = (m.use ?? (from === to ? (p.use && p.use !== to ? 'both' : to) : to)) as 'am' | 'pm' | 'both';
    const products: SkinProduct[] = skin.products.map((x) => (x.id === id && targetUse ? { ...x, use: targetUse } : x));
    if (targetUse) await logService('skinShelf').update(id, { use: targetUse });
    await saveRoutine('am', m.lists.am, skin.saved.am, products);
    await saveRoutine('pm', m.lists.pm, skin.saved.pm, products);
    if (m.use) removedToast(t('routine.step.moved', { name: p.name, when: t(`skin.sched.${m.use}`) }), () => void (async () => {
      await logService('skinShelf').update(id, { use: prevUse });
      for (let i = 0; i < 2; i++) { const w = (['am', 'pm'] as const)[i]; if (prev[i]) await repo().put(prev[i]!); else if (await repo().get(routineId(w))) await repo().remove(routineId(w)); }
      emitLogChange('skinLog');
    })());
  } catch { fail(); }
}

/**
 * Take a basic step (cleanser, moisturiser, SPF) out of a routine: her list is saved as hers with `basic:<type>` in the removed list, so the builder does not add it
 * again and it does not come back as "Missing". One Undo puts the previous routine record back.
 */
export async function removeBasic(w: When, type: string, name: string, list: SkinProduct[], prev: SavedRoutine | undefined, products: readonly SkinProduct[]): Promise<void> {
  try {
    const before = await repo().get(routineId(w));
    await saveRoutine(w, list, { ids: list.map((p) => p.id), removed: [...(prev?.removed ?? []), `basic:${type}`], ...(prev?.days ? { days: prev.days } : {}) }, products);
    removedToast(t('routine.editor.stepRemoved', { name }), () => void (async () => {
      if (before) await repo().put(before); else if (await repo().get(routineId(w))) await repo().remove(routineId(w));
      emitLogChange('skinLog');
    })());
  } catch { fail(); }
}

export { dayId, resetDay, setDayAdd, setDayNight, setDayOrder, setDaySkip } from './dayStore.ts';

/* ---------- tolerance level ---------- */
/** Set the skin tolerance level (one synced record; nothing else is touched, so edits and day overrides survive). One Undo puts the old level back. */
export async function setSkinLevel(next: SkinLevel): Promise<void> {
  try {
    const prev = await repo().get(LEVEL_ID);
    await repo().put({ ...prev, id: LEVEL_ID, kind: 'level', level: next } as never);
    emitLogChange('skinLog');
    removedToast(t('skin.level.set', { level: t(`skin.level.${next}`) }), () => void (async () => {
      if (prev) await repo().put(prev); else await repo().remove(LEVEL_ID);
      emitLogChange('skinLog');
    })());
  } catch { fail(); }
}
