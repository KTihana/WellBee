import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { sectionOfItemType } from '../../lib/sections.ts';
import { addProduct, backToSuggested, checkId, chooseEvery, ensureAnchor, ensureItem, finishGuided, ITEM_ID, markDone, removeProduct, routineTo, saveRoutine, setEvery, setFeel, setHairType, setOnCalendar, setScalp, setWashMode, stepsId, tapStep, toggleSkip, toggleWash, toggleTick, washedToday, washOn } from './actions.ts';
import { hairHistory } from './history.ts';
import type { Hair } from './hooks.ts';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'hidden' }; });

const g = globalThis as unknown as Record<string, unknown>;
beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  const ls = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => { ls.set(k, v); }, removeItem: (k: string) => { ls.delete(k); }, clear: () => ls.clear() } });
  g.window = { addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage };
});
beforeEach(async () => {
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});
const D = '2026-11-10';

describe('Hair care stores', () => {
  it('shelf: add and remove (soft delete)', async () => {
    await addProduct({ name: 'Argan oil', type: 'oil' });
    const [p] = await repos.hairShelf.all();
    expect(p).toMatchObject({ name: 'Argan oil', type: 'oil' });
    await removeProduct(p);
    expect((await repos.hairShelf.all()).filter((x) => !x.deletedAt).length).toBe(0);
  });
  it('settings: first open anchors today once; every is clamped; hair type is stored; washOn moves the anchor', async () => {
    await ensureAnchor(D); await ensureAnchor('2026-12-01');
    expect(await repos.hairLog.get('settings')).toMatchObject({ kind: 'settings', anchor: D });
    await setEvery(40);
    expect((await repos.hairLog.get('settings'))?.every).toBe(14);
    await setHairType('curly');
    expect(await repos.hairLog.get('settings')).toMatchObject({ hairType: 'curly', anchor: D });
    await washOn('2026-11-12');
    expect((await repos.hairLog.get('settings'))?.anchor).toBe('2026-11-12');
  });
  it('edited routine and Back to suggested', async () => {
    await addProduct({ name: 'Shampoo', type: 'shampoo' });
    const products = await repos.hairShelf.all();
    await saveRoutine('wash', products, undefined, products);
    expect(await repos.hairLog.get('routine:wash')).toMatchObject({ kind: 'routine', when: 'wash', ids: [products[0].id] });
    await backToSuggested();
    expect(await repos.hairLog.get('routine:wash')).toBeUndefined();
  });
  it('skip toggles per day; check-in sets and clears', async () => {
    await toggleSkip(D, 'p1'); await toggleSkip(D, 'p2');
    expect((await repos.hairLog.get(`skip:${D}`))?.skipped).toEqual(['p1', 'p2']);
    await toggleSkip(D, 'p1'); await toggleSkip(D, 'p2');
    expect(await repos.hairLog.get(`skip:${D}`)).toBeUndefined();
    await setFeel(D, 'good');
    expect((await repos.hairLog.get(`check:${D}`))?.feel).toBe('good');
    await setFeel(D, null);
    expect(await repos.hairLog.get(`check:${D}`)).toBeUndefined();
  });
});

describe('Wash days: a plan (Set days) or "When I wash"', () => {
  it('the scalp answers never change her choice by themselves; choosing (or Use this) settles the suggestion', async () => {
    await ensureAnchor(D); await chooseEvery(3);
    await setScalp('2026-11-11', 'oily'); await setScalp('2026-11-12', 'oily');
    expect((await repos.hairLog.get('settings'))?.every).toBe(3);
    await chooseEvery(2);
    expect(await repos.hairLog.get('settings')).toMatchObject({ every: 2, learnedOn: '2026-11-12' });
  });
  it('When I wash: the repeating Calendar item is hidden, nothing is deleted, and switching back keeps the plan', async () => {
    await ensureAnchor(D); await chooseEvery(4); await setOnCalendar(true);
    expect((await repos.calendarItems.get(ITEM_ID))?.archived).toBe(false);
    await setWashMode('log');
    expect(await repos.hairLog.get('settings')).toMatchObject({ washMode: 'log', every: 4, anchor: D });
    expect((await repos.calendarItems.get(ITEM_ID))?.archived).toBe(true);
    await setWashMode('plan');
    expect(await repos.hairLog.get('settings')).toMatchObject({ washMode: 'plan', every: 4 });
  });
  it('Washed today: one tap logs a done wash in the Calendar, the same tap removes it; other days work the same', async () => {
    const washes = async () => (await repos.calendarItems.all()).filter((i) => i.id.startsWith('hairwash:') && !i.deletedAt);
    await toggleWash(D);
    let w = await washes();
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ type: 'haircare', status: 'done', recurrence: { kind: 'once', startDate: D } });
    await toggleWash('2026-11-08');
    expect(await washes()).toHaveLength(2);
    await toggleWash(D);
    w = await washes();
    expect(w.map((i) => (i.recurrence as { startDate: string }).startDate)).toEqual(['2026-11-08']);
  });
});

describe('Hair care calendar item and ticks', () => {
  it('the item is created hidden, follows the wash interval and anchor, and can be put on the calendar', async () => {
    await ensureAnchor(D);
    const it = await ensureItem();
    expect(it).toMatchObject({ id: ITEM_ID, type: 'haircare', archived: true, recurrence: { kind: 'everyNDays', startDate: D, interval: 3 } });
    await setEvery(5); await washOn('2026-11-12');
    expect((await repos.calendarItems.get(ITEM_ID))?.recurrence).toMatchObject({ startDate: '2026-11-12', interval: 5 });
    await setOnCalendar(true);
    expect((await repos.calendarItems.get(ITEM_ID))?.archived).toBe(false);
    await setOnCalendar(false);
    expect((await repos.calendarItems.get(ITEM_ID))?.archived).toBe(true);
  });
  it('a tap ticks and unticks; finishing the guided routine never unticks', async () => {
    await toggleTick(D);
    let rows = (await repos.calendarCompletions.all()).filter((r) => !r.deletedAt && r.itemId === ITEM_ID && r.status === 'done');
    expect(rows.map((r) => r.date)).toEqual([D]);
    await markDone(D);
    rows = (await repos.calendarCompletions.all()).filter((r) => !r.deletedAt && r.itemId === ITEM_ID && r.status === 'done');
    expect(rows.length).toBe(1);
    await toggleTick(D);
    expect((await repos.calendarCompletions.all()).filter((r) => !r.deletedAt && r.itemId === ITEM_ID && r.status === 'done').length).toBe(0);
    await markDone('2026-11-11');
    expect((await repos.calendarCompletions.all()).some((r) => !r.deletedAt && r.date === '2026-11-11' && r.status === 'done')).toBe(true);
  });
  it('the calendar item belongs to the haircare section', () => {
    expect(sectionOfItemType('haircare')).toBe('haircare');
  });
  it('past-day tapStep, finishGuided, setFeel and washedToday do not mutate today', async () => {
    const PAST = '2026-04-10';
    const TODAY = '2026-04-12';
    await tapStep(TODAY, ['s1', 'c1'], 's1');
    await setFeel(TODAY, 'great');

    await tapStep(PAST, ['s1', 'c1'], 'c1');
    await setFeel(PAST, 'good');
    await washedToday(PAST, ['s1', 'c1'], false);

    expect((await repos.hairLog.get(stepsId(TODAY)))?.stepsDone).toEqual(['s1']);
    expect((await repos.hairLog.get(stepsId(PAST)))?.stepsDone).toEqual(['c1']);
    expect((await repos.hairLog.get(checkId(TODAY)))?.feel).toBe('great');
    expect((await repos.hairLog.get(checkId(PAST)))?.feel).toBe('good');
    const washes = (await repos.calendarItems.all()).filter((i) => i.id.startsWith('hairwash:') && !i.deletedAt);
    expect(washes.map((i) => (i.recurrence as { startDate: string }).startDate)).toEqual([PAST]);
    await finishGuided('2026-04-09', ['s1', 'c1'], ['s1'], ['c1']);
    expect((await repos.hairLog.get(stepsId('2026-04-09')))?.stepsSkipped).toEqual(['c1']);
    expect(routineTo(true, '?dnaDemo=1', PAST)).toBe(`/haircare/routine?lazy=1&day=${PAST}`);
  });
  it('washedToday toggles only the wash record and never ticks or clears product steps', async () => {
    await tapStep(D, ['s1', 'c1'], 's1');
    await washedToday(D);
    expect((await repos.hairLog.get(stepsId(D)))?.stepsDone).toEqual(['s1']);
    let washes = (await repos.calendarItems.all()).filter((i) => i.id.startsWith('hairwash:') && !i.deletedAt);
    expect(washes).toHaveLength(1);
    await washedToday(D);
    expect((await repos.hairLog.get(stepsId(D)))?.stepsDone).toEqual(['s1']);
    washes = (await repos.calendarItems.all()).filter((i) => i.id.startsWith('hairwash:') && !i.deletedAt);
    expect(washes).toHaveLength(0);
  });
});

describe('Hair Progress history (hairHistory)', () => {
  const t = ((key: string, opts?: Record<string, unknown>) => {
    const map: Record<string, string> = {
      'hair.kind.wash': 'Wash day',
      'hair.kind.light': 'Light day',
      'hair.kind.rest': 'Rest day',
      'hair.hero.mask': 'Mask day',
      'routine.hist.done': 'Done',
      'today.mood.level.good': 'Good',
    };
    if (key === 'routine.steps') return `${opts?.count} steps`;
    return map[key] ?? key;
  }) as never;

  const baseHair = (over: Partial<Hair>): Hair => ({
    today: '2026-12-07',
    free: true,
    washes: [],
    feels: {},
    stepTicks: {},
    stepSkips: {},
    daySnaps: {},
    ...over,
  } as Hair);

  it('in free mode, does not show Wash day unless wash day is checked (even with ticked steps or legacy wash snap)', () => {
    const hair = baseHair({
      stepTicks: { '2026-12-07': ['p1', 'p2'] },
      daySnaps: { '2026-12-07': { kind: 'wash', mask: false, oil: false } },
      feels: { '2026-12-07': 'good' },
    });
    const { data, lineOf } = hairHistory(hair, new Set(), '2026-12-01', t);
    expect(data['2026-12-07']).toEqual({ status: 'partial', face: 'good' });
    expect(lineOf('2026-12-07')).toBe('2 steps · Good');
  });

  it('in free mode, shows Wash day when wash day is checked (with 0 steps or partial steps)', () => {
    const hair = baseHair({
      washes: ['2026-12-07', '2026-12-06'],
      stepTicks: { '2026-12-06': ['p1'] },
    });
    const { data, lineOf } = hairHistory(hair, new Set(), '2026-12-01', t);
    expect(data['2026-12-07']?.status).toBe('done');
    expect(lineOf('2026-12-07')).toBe('Wash day');
    expect(data['2026-12-06']?.status).toBe('done');
    expect(lineOf('2026-12-06')).toBe('Wash day · 1 steps');
  });
});
