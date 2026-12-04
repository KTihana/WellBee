import i18n from '../../i18n';
import { emitLogChange, logCreate, logRemove, logService, logUpdate, useToast } from '../../lib/log';
import type { CalendarItem, DateKey } from '../../lib/db/entities.ts';
import type { HairFeel, HairKind, HairLogEntry, HairProduct, HairType } from '../../lib/db/hair-entities.ts';
import { DEFAULT_EVERY } from '../../lib/hair/catalog.ts';
import { clampEvery, everyOf } from '../../lib/hair/schedule.ts';
import type { Scalp, Shed } from '../../lib/hair/learn.ts';
import { removedToast } from '../routine/undo.ts';
import { savedFrom, type SavedRoutine } from '../../lib/hair/suggest.ts';
import { weekdayOf, toggleAll, toggleStep, toggleSkip as toggleSkipTick, finishRoutine as finishTicks, type TickState } from '../../lib/careDays.ts';
import '../routine/strings.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));

/** Path of the guided routine; keeps the current query (dev `?dnaDemo=1` etc.), adds `lazy=1` for the Lazy version and optional `day`. */
export function routineTo(lazy: boolean, search: string, day?: DateKey): string {
  const q = new URLSearchParams(search);
  q.delete('dnaDemo'); // demo DNA never rides along in a link
  if (lazy) q.set('lazy', '1'); else q.delete('lazy');
  if (day) q.set('day', day); else q.delete('day');
  const s = q.toString();
  return `/haircare/routine${s ? `?${s}` : ''}`;
}

/* ---------- the shelf ---------- */
export type ProductInput = Omit<HairProduct, 'id' | 'createdAt' | 'updatedAt'>;
export const addProduct = (p: ProductInput) => logCreate('hairShelf', p, t('hair.added', { name: p.name }));
export const saveProduct = (p: HairProduct, patch: Partial<HairProduct>) => logUpdate('hairShelf', p.id, patch, t('hair.saved'));
export const removeProduct = (p: HairProduct) => logRemove('hairShelf', p.id, t('hair.removed', { name: p.name }));

/* ---------- settings (one record, `settings`) ---------- */
const repo = () => logService('hairLog').repo;
export const SETTINGS_ID = 'settings';
async function putSettings(patch: Partial<HairLogEntry>): Promise<HairLogEntry> {
  const cur = await repo().get(SETTINGS_ID);
  const next = { ...cur, ...patch, id: SETTINGS_ID, kind: 'settings' } as HairLogEntry;
  await repo().put(next as never);
  emitLogChange('hairLog');
  return next;
}
/** The first time the page opens, today is a wash day: the plan is counted from there. */
export async function ensureAnchor(today: DateKey): Promise<void> {
  try {
    const cur = await repo().get(SETTINGS_ID);
    if (!cur?.anchor || !cur?.hairType) {
      const s = await putSettings({ anchor: cur?.anchor ?? today, hairType: cur?.hairType ?? 'wavy' });
      await syncItem(s);
    }
  } catch { /* locked */ }
}
/** Wash every N days (the -/+ in Edit). The calendar item follows. */
export async function setEvery(n: number): Promise<void> { try { await syncItem(await putSettings({ every: clampEvery(n) })); } catch { fail(); } }
/** The latest scalp answer: a rhythm she chose (or accepted) is counted from here, so older answers never suggest it again. */
async function latestScalp(): Promise<DateKey | undefined> {
  return (await logService('hairLog').list()).filter((e) => e.kind === 'scalp' && e.date && e.scalp).map((e) => e.date!).sort().pop();
}
/** Her choice of "wash every N days" (the -/+, or "Use this" on the scalp suggestion). The scalp answers so far are then dealt with. */
export async function chooseEvery(n: number): Promise<void> { try { await syncItem(await putSettings({ every: clampEvery(n), learnedOn: await latestScalp() })); } catch { fail(); } }

/* ---------- "When I wash": no plan at all, each wash is logged on the day it happens (and shows in the Calendar as a done wash) ---------- */
export const WASH_PREFIX = 'hairwash:';
/** Switch between a plan (Set days) and "When I wash". Nothing is deleted: logged washes and the plan settings are kept. The plan's Calendar repeat is hidden in the free mode. */
export async function setWashMode(mode: 'plan' | 'log'): Promise<void> {
  try {
    await putSettings({ washMode: mode });
    if (mode === 'log') { const it = await logService('calendarItems').get(ITEM_ID); if (it && !it.archived) await logService('calendarItems').update(it.id, { archived: true }); }
  } catch { fail(); }
}
async function washesOn(date: DateKey): Promise<{ id: string }[]> {
  return (await logService('calendarItems').list()).filter((i) => i.id.startsWith(`${WASH_PREFIX}${date}`) && !i.deletedAt);
}
/** One tap "Washed today" (or on another day): logs a done wash in the Calendar; the same tap removes it again. Undo toast both ways. */
export async function toggleWash(date: DateKey): Promise<void> {
  try {
    const have = await washesOn(date);
    if (have.length) { for (const w of have) await logRemove('calendarItems', w.id, t('hair.free.removed')); return; }
    await logCreate('calendarItems', { id: `${WASH_PREFIX}${date}:${Date.now().toString(36)}`, title: t('hair.free.calTitle'), type: 'haircare', recurrence: { kind: 'once', startDate: date }, status: 'done' } as never, t('hair.free.logged'));
  } catch { fail(); }
}
/** A wash on this day is a done wash in the Calendar: created once (never a second one), so the Washed today tap and the ticked routine share one record. */
export async function logWash(date: DateKey): Promise<void> {
  try { if ((await washesOn(date)).length) return; await toggleWash(date); } catch { fail(); }
}
/**
 * "Washed today" (When I wash): the wash is logged and the routine is ticked as done in one tap; the same tap again removes the wash and clears the ticks.
 * The ticks are the card's own steps, so ticking the steps one by one reaches the same state (see `logWash`).
 */
export async function washedToday(date: DateKey, all: readonly string[], washed: boolean, snap?: DaySnap): Promise<void> {
  try {
    const cur = await readTicks(date);
    if (washed === cur.complete) await writeTicks(date, cur, toggleAll(all, cur.stored, cur.complete, cur.skipped), snap); // not washed + not complete = tick all; washed + complete = clear
    await toggleWash(date);
  } catch { fail(); }
}
/** Hair type (optional): sets the wash interval unless she chose one herself. */
export async function setHairType(h: HairType | undefined): Promise<void> { try { await syncItem(await putSettings({ hairType: h })); } catch { fail(); } }
export async function setHeat(on: boolean): Promise<void> { try { await putSettings({ heat: on }); } catch { fail(); } }
/** "Wash on this day": the wash days are counted from it. */
export async function washOn(date: DateKey): Promise<void> { try { await syncItem(await putSettings({ anchor: date })); } catch { fail(); } }

/* ---------- the Calendar item behind the routine ---------- */
export const ITEM_ID = 'hair-care';
export const DEFAULT_TIME = '19:00';
const rule = (s: HairLogEntry | undefined) => ({ kind: 'everyNDays' as const, startDate: s?.anchor ?? dayKeyOf(), interval: everyOf(s ?? { every: DEFAULT_EVERY }) });

/** The routine's calendar item is the ONE place a tick lives: created quietly the first time it is ticked or put on the calendar, hidden (`archived`) until "Add to calendar" is on. */
export async function ensureItem(): Promise<CalendarItem> {
  const svc = logService('calendarItems');
  const cur = await svc.get(ITEM_ID);
  if (cur) return cur;
  const r = await svc.create({ id: ITEM_ID, title: t('hair.routines.calTitle'), type: 'haircare', time: DEFAULT_TIME, recurrence: rule(await repo().get(SETTINGS_ID)), archived: true });
  return r.record;
}
/** The calendar item repeats on the wash days (same anchor and interval as the plan). */
async function syncItem(s: HairLogEntry): Promise<void> {
  const svc = logService('calendarItems');
  const it = await svc.get(ITEM_ID);
  if (!it) return;
  const r = rule(s);
  const cur = it.recurrence;
  if (cur.kind === 'everyNDays' && cur.startDate === r.startDate && cur.interval === r.interval) return;
  await svc.update(it.id, { recurrence: r });
}
export async function retitleItem(): Promise<void> {
  const svc = logService('calendarItems');
  const it = await svc.get(ITEM_ID);
  if (it && it.title !== t('hair.routines.calTitle')) await svc.update(it.id, { title: t('hair.routines.calTitle') });
}
export async function setOnCalendar(on: boolean): Promise<void> {
  try { const it = await ensureItem(); await syncItem((await repo().get(SETTINGS_ID)) ?? ({} as HairLogEntry)); await logService('calendarItems').update(it.id, { archived: !on }); } catch { fail(); }
}
export async function setRoutineTime(time: string): Promise<void> {
  try { const it = await ensureItem(); await logService('calendarItems').update(it.id, { time }); } catch { fail(); }
}

/* ---------- ticks (calendar completions of the routine item) ---------- */
async function rowOn(date: DateKey) {
  return (await logService('calendarCompletions').list(date)).find((r) => r.itemId === ITEM_ID);
}
/** One tap on a day: tick, or untick when already ticked. Shows the Undo toast. */
export async function toggleTick(date: DateKey): Promise<void> {
  try {
    const it = await ensureItem();
    const row = await rowOn(date);
    if (row?.status === 'done') { await logRemove('calendarCompletions', row.id, t('hair.routines.unticked')); return; }
    if (row) { await logUpdate('calendarCompletions', row.id, { status: 'done', completedAt: new Date().toISOString() }, t('hair.routines.ticked')); return; }
    await logCreate('calendarCompletions', { itemId: it.id, date, status: 'done', completedAt: new Date().toISOString() }, t('hair.routines.ticked'));
  } catch { fail(); }
}
/** The guided routine finished: tick it for the day (never unticks, no toast: the finish screen says it). */
export async function markDone(date: DateKey): Promise<void> {
  try {
    const it = await ensureItem();
    const row = await rowOn(date);
    if (row?.status === 'done') return;
    if (row) await logService('calendarCompletions').update(row.id, { status: 'done', completedAt: new Date().toISOString() });
    else await logService('calendarCompletions').create({ itemId: it.id, date, status: 'done', completedAt: new Date().toISOString() });
  } catch { fail(); }
}

/** The routine is not done any more (a step was unticked): drops the day's completion quietly. */
async function unmarkDone(date: DateKey): Promise<void> {
  const row = await rowOn(date);
  if (row?.status === 'done') await logService('calendarCompletions').remove(row.id);
}

/* ---------- ticks, step by step: the steps ticked on a card are `steps:<date>`; the routine counts as done when every main step is ticked ---------- */
export const stepsId = (d: DateKey) => `steps:${d}`;
async function readTicks(date: DateKey): Promise<{ stored: string[]; skipped: string[]; complete: boolean }> {
  const rec = await repo().get(stepsId(date));
  return { stored: rec?.stepsDone ?? [], skipped: rec?.stepsSkipped ?? [], complete: (await rowOn(date))?.status === 'done' };
}
/** What the day was when it was ticked: the step names and the kind of day (wash, mask, oil). */
export interface DaySnap { labels: Record<string, string>; dayKind: 'wash' | 'light' | 'rest'; mask: boolean; oil: boolean }
async function writeTicks(date: DateKey, before: { complete: boolean }, next: TickState, snap?: DaySnap): Promise<void> {
  const rec = await repo().get(stepsId(date));
  if (next.stored.length || next.skipped.length || rec) await repo().put({ ...rec, id: stepsId(date), kind: 'steps', date, stepsDone: next.stored, stepsSkipped: next.skipped.length ? next.skipped : undefined, ...(snap ? { labels: { ...(rec?.labels ?? {}), ...snap.labels }, dayKind: snap.dayKind, mask: snap.mask, oil: snap.oil } : {}) } as never);
  if (next.complete !== before.complete) { if (next.complete) await markDone(date); else await unmarkDone(date); }
  emitLogChange('hairLog');
}
/** One tap on a step of the card: ticks it in place (or unticks it). `all` = every id on the card. */
export async function tapStep(date: DateKey, all: readonly string[], id: string, snap?: DaySnap): Promise<void> {
  try { const cur = await readTicks(date); await writeTicks(date, cur, toggleStep(all, cur.stored, cur.complete, id, cur.skipped), snap); } catch { fail(); }
}
/** "Skip today" on a step (or take the skip back): she chose to leave it out, so it does not count against her and the routine can still be finished. */
export async function skipStep(date: DateKey, all: readonly string[], id: string, snap?: DaySnap): Promise<void> {
  try { const cur = await readTicks(date); await writeTicks(date, cur, toggleSkipTick(all, cur.stored, cur.complete, id, cur.skipped), snap); } catch { fail(); }
}
/** "Done all": ticks every step, or clears them when all are ticked. */
export async function tapAll(date: DateKey, all: readonly string[], snap?: DaySnap): Promise<void> {
  try { const cur = await readTicks(date); await writeTicks(date, cur, toggleAll(all, cur.stored, cur.complete, cur.skipped), snap); } catch { fail(); }
}

/** The guided routine finished: what she did is ticked, what she skipped stays skipped (never ticked by finishing), and the routine is finished. */
export async function finishGuided(date: DateKey, all: readonly string[], done: readonly string[], skipped: readonly string[], snap?: DaySnap): Promise<void> {
  try {
    const cur = await readTicks(date);
    const next = finishTicks(all, cur.stored, cur.skipped, done, skipped);
    const rec = await repo().get(stepsId(date));
    await repo().put({ ...rec, id: stepsId(date), kind: 'steps', date, stepsDone: next.stored, stepsSkipped: next.skipped.length ? next.skipped : undefined, ...(snap ? { labels: { ...(rec?.labels ?? {}), ...snap.labels }, dayKind: snap.dayKind, mask: snap.mask, oil: snap.oil } : {}) } as never);
    if (next.complete) await markDone(date);
    emitLogChange('hairLog');
  } catch { fail(); }
}

/* ---------- check-in ---------- */
export const checkId = (d: DateKey) => `check:${d}`;
/** The hair check-in for a day: one tap sets it, the same tap again clears it. */
export async function setFeel(date: DateKey, feel: HairFeel | null): Promise<void> {
  try {
    if (feel === null) { if (await repo().get(checkId(date))) await repo().remove(checkId(date)); }
    else await repo().put({ ...(await repo().get(checkId(date))), id: checkId(date), kind: 'check', date, feel } as never);
    emitLogChange('hairLog');
  } catch { fail(); }
}

/* ---------- her edited routine, skip today ---------- */
export const routineId = (k: HairKind) => `routine:${k}`;
export const skipId = (d: DateKey) => `skip:${d}`;

/** Save her routine (ids in order): instant, no Save button. From then on it is her routine; new shelf products still slot in. */
export async function saveRoutine(k: HairKind, list: HairProduct[], prev: SavedRoutine | undefined, products: readonly HairProduct[], days?: Record<string, number[]>): Promise<void> {
  try {
    const rec = savedFrom(list, prev, products, k);
    const d = days ?? rec.days;
    await repo().put({ ...(await repo().get(routineId(k))), id: routineId(k), kind: 'routine', when: k, ...rec, days: d && Object.keys(d).length ? d : undefined } as never);
    emitLogChange('hairLog');
  } catch { fail(); }
}

/** "Back to suggested": drops both edited routines. One Undo puts them back. */
export async function backToSuggested(): Promise<void> {
  try {
    const kinds = ['wash', 'light'] as const;
    const prev = await Promise.all(kinds.map((k) => repo().get(routineId(k))));
    for (let i = 0; i < kinds.length; i++) if (prev[i]) await repo().remove(routineId(kinds[i]));
    emitLogChange('hairLog');
    const expiresAt = Date.now() + 6000;
    let used = false;
    useToast.getState().show(t('hair.edit.backDone'), { expiresAt, undo: async () => {
      if (used || Date.now() > expiresAt) return false;
      used = true;
      for (const p of prev) if (p) await repo().put(p);
      emitLogChange('hairLog');
      return true;
    } });
  } catch { fail(); }
}

/** Tap a product line in the day sheet: skip it just that day (or take the skip back). The routine itself is unchanged. */
export async function toggleSkip(date: DateKey, productId: string): Promise<void> {
  try {
    const cur = (await repo().get(skipId(date)))?.skipped ?? [];
    const next = cur.includes(productId) ? cur.filter((x) => x !== productId) : [...cur, productId];
    if (next.length) await repo().put({ ...(await repo().get(skipId(date))), id: skipId(date), kind: 'skip', date, skipped: next } as never);
    else if (await repo().get(skipId(date))) await repo().remove(skipId(date));
    emitLogChange('hairLog');
  } catch { fail(); }
}

/** The days a step happens on (ISO weekdays), or `undefined` for every time. Saves the routine as hers. */
export function setStepDays(k: HairKind, productId: string, days: number[] | undefined, list: HairProduct[], prev: SavedRoutine | undefined, products: readonly HairProduct[]): Promise<void> {
  const d = { ...(prev?.days ?? {}) };
  if (days?.length) d[productId] = days; else delete d[productId];
  return saveRoutine(k, list, prev, products, d);
}

/* ---------- extra routines (a scalp treatment, a weekly mask): `extra:<id>` ---------- */
export async function addExtra(name?: string): Promise<string | undefined> {
  try { const r = await logCreate('hairLog', { kind: 'extra', name: name ?? t('routine.editor.newName'), weekdays: [weekdayOf(dayKeyOf())], ids: [] } as never, t('routine.editor.routineAdded')); return r?.id; } catch { fail(); return undefined; }
}
export async function saveExtra(id: string, patch: Partial<Pick<HairLogEntry, 'name' | 'weekdays' | 'ids'>>): Promise<void> {
  try { await repo().put({ ...(await repo().get(id)), id, ...patch } as never); emitLogChange('hairLog'); } catch { fail(); }
}
export const removeExtra = (id: string) => logRemove('hairLog', id, t('routine.editor.routineRemoved'));

/* ---------- scalp feel (the wash interval learns from it) and the monthly shedding check ---------- */
export const scalpId = (d: DateKey) => `scalp:${d}`;
export const massageId = (d: DateKey) => `massage:${d}`;
export const shedId = (month: string) => `shed:${month}`;

/** One-tap scalp massage log for a day (same tap clears it). */
export async function toggleScalpMassage(date: DateKey): Promise<void> {
  try {
    const id = massageId(date);
    if (await repo().get(id)) {
      await repo().remove(id);
    } else {
      await repo().put({ id, kind: 'massage', date } as never);
    }
    emitLogChange('hairLog');
  } catch { fail(); }
}

/** How the scalp feels today (one tap, the same tap clears it). Two "Oily" in a row or three "Fresh" only suggest a rhythm on the Wash days card; her choice is never changed by itself. */
export async function setScalp(date: DateKey, feel: Scalp | null): Promise<void> {
  try {
    if (feel === null) { if (await repo().get(scalpId(date))) await repo().remove(scalpId(date)); emitLogChange('hairLog'); return; }
    await repo().put({ ...(await repo().get(scalpId(date))), id: scalpId(date), kind: 'scalp', date, scalp: feel } as never);
    emitLogChange('hairLog'); // the answers only SUGGEST a rhythm (Wash days card); nothing changes by itself
  } catch { fail(); }
}

/** The shedding check of a month (one tap, the same tap clears it). */
export async function setShed(month: string, shed: Shed | null): Promise<void> {
  try {
    if (shed === null) { if (await repo().get(shedId(month))) await repo().remove(shedId(month)); }
    else await repo().put({ ...(await repo().get(shedId(month))), id: shedId(month), kind: 'shedding', date: `${month}-01`, shed } as never);
    emitLogChange('hairLog');
  } catch { fail(); }
}

/** Take a basic step (shampoo, conditioner) out of the wash routine: it stays out (`basic:<type>` in the removed list, no "Missing", not re-added). One Undo puts the previous record back. */
export async function removeBasic(k: HairKind, type: string, name: string, list: HairProduct[], prev: SavedRoutine | undefined, products: readonly HairProduct[]): Promise<void> {
  try {
    const before = await repo().get(routineId(k));
    await saveRoutine(k, list, { ids: list.map((p) => p.id), removed: [...(prev?.removed ?? []), `basic:${type}`], ...(prev?.days ? { days: prev.days } : {}) }, products);
    removedToast(t('routine.editor.stepRemoved', { name }), () => void (async () => {
      if (before) await repo().put(before); else if (await repo().get(routineId(k))) await repo().remove(routineId(k));
      emitLogChange('hairLog');
    })());
  } catch { fail(); }
}
