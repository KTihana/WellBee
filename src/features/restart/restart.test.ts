import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { formatHlc, parseHlc } from '../../lib/sync/hlc.ts';
import { enableTracking, getRec, resetTrackerCache } from '../../lib/sync/tracker.ts';
import { useSettings } from '../../store/settings';

const g = globalThis as unknown as Record<string, unknown>;
beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  const ls = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => { ls.set(k, v); }, removeItem: (k: string) => { ls.delete(k); }, clear: () => ls.clear() } });
  g.window = { addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage };
  g.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {}, documentElement: {} };
});
beforeEach(async () => {
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});
const r = () => import('./restart.ts');
const old = new Date(Date.now() - 864e5).toISOString();

async function fill() {
  await repos.waterLog.put({ id: 'w1', date: '2026-11-09', ml: 250 } as never);
  await repos.moodLog.put({ id: 'm1', date: '2026-11-09', mood: 3 } as never);
  await repos.periods.put({ id: 'p1', start: '2026-10-20' } as never);
  await repos.routines.put({ id: 'mine', name: 'My routine', steps: [] } as never);
  await repos.calendarItems.put({ id: 'cal1', title: 'Yoga', routineId: 'mine' } as never);
  await repos.shoppingList.put({ id: 'buy1', name: 'Oats', done: false } as never);
  await repos.settings.put({ id: 'pref:waterGoal', value: 10 } as never);
  await repos.settings.put({ id: 'pref:order:today', value: ['b', 'a'] } as never);
  await repos.settings.put({ id: 'fav:apple', foodId: 'apple', on: true, at: old } as never);
  await repos.recipes.put({ id: 'rec1', name: 'Soup' } as never);
  await repos.inventory.put({ id: 'inv1', name: 'Oats', quantity: 1, unit: 'pcs', prices: [], history: [{ at: old, data: {} }] } as never);
  await repos.profile.setMain({ goals: ['sleep'], heightCm: 168, allergies: ['nuts'], pregnancyMode: 'pregnant', asked: {}, equipment: [] } as never);
  await repos.skinShelf.put({ id: 'sh1', name: 'Gel', type: 'cleanser' } as never);
  await repos.skinLog.put({ id: 'routine:am', kind: 'routine', when: 'am', ids: ['sh1'], removed: [] } as never);
  await repos.skinLog.put({ id: 'check:2026-11-09', kind: 'check', date: '2026-11-09', feel: 'dry' } as never);
  await repos.skinLog.put({ id: 'skip:2026-11-09', kind: 'skip', date: '2026-11-09', skipped: ['sh1'] } as never);
  await repos.skinLog.put({ id: 'swap:2026-11-09', kind: 'swap', date: '2026-11-09', night: 'C' } as never);
  await repos.skinLog.put({ id: 'tr1', kind: 'treatment', date: '2026-11-09', treatment: 'peel' } as never);
  await repos.skinLog.put({ id: 'season', kind: 'season', season: 'winter' } as never);
  await repos.skinLog.put({ id: 'goal', kind: 'goal', goal: 'acne' } as never);
  await repos.hairShelf.put({ id: 'hs1', name: 'Shampoo', type: 'shampoo' } as never);
  await repos.hairLog.put({ id: 'routine:wash', kind: 'routine', when: 'wash', ids: ['hs1'], removed: [] } as never);
  await repos.hairLog.put({ id: 'settings', kind: 'settings', every: 4, anchor: '2026-11-01' } as never);
  await repos.hairLog.put({ id: 'check:2026-11-09', kind: 'check', date: '2026-11-09', feel: 'good' } as never);
  await repos.hairLog.put({ id: 'skip:2026-11-09', kind: 'skip', date: '2026-11-09', skipped: ['hs1'] } as never);
  await repos.goals.put({ id: 'goal1', kind: 'custom', title: 'Run 10 km', milestones: [{ id: 'm', label: '5 km' }] } as never);
  await repos.experiments.put({ id: 'ex1', kind: 'experiment', preset: 'magnesium', startDate: '2026-11-01', weeks: 2, watch: ['sleep'] } as never);
  await repos.experiments.put({ id: 'tick:ex1:2026-11-02', kind: 'tick', expId: 'ex1', date: '2026-11-02' } as never);
  await repos.calendarCompletions.put({ id: 'tick1', itemId: 'skin-am', date: '2026-11-09', status: 'done' } as never);
  useSettings.setState({ theme: 'mono', textSize: 'large', waterGoalGlasses: 10, pregnancy: 'pregnant' });
}

describe('Restart', () => {
  it('clears logs, resets settings, keeps owned things, her routines, calendar plans and shopping list', async () => {
    await fill();
    await new Promise((res) => setTimeout(res, 5));
    const { restartEverywhere, MARKER } = await r();
    await restartEverywhere();
    expect(await repos.waterLog.all()).toEqual([]);
    expect(await repos.moodLog.all()).toEqual([]);
    expect(await repos.periods.all()).toEqual([]);
    expect(await repos.routines.get('mine')).toBeDefined();
    expect(await repos.calendarItems.get('cal1')).toBeDefined();
    expect(await repos.shoppingList.get('buy1')).toBeDefined();
    expect((await repos.routines.all()).map((x) => x.id)).toEqual(['mine']); // nothing new made
    expect(await repos.settings.get('pref:waterGoal')).toBeUndefined();
    expect(await repos.settings.get('pref:order:today')).toBeUndefined();
    expect(await repos.settings.get('fav:apple')).toBeDefined();
    expect(await repos.settings.get(MARKER)).toBeDefined();
    expect(await repos.recipes.get('rec1')).toBeDefined();
    // skincare: check-ins, skips, swaps and calendar ticks are logs (cleared); the shelf and her edited routine stay
    expect((await repos.skinLog.all()).map((x) => x.id)).toEqual(['routine:am']);
    expect(await repos.calendarCompletions.all()).toEqual([]);
    expect(await repos.skinShelf.get('sh1')).toBeDefined();
    // hair care: check-ins and skips go; the shelf, her edited routine and her wash settings stay
    expect((await repos.hairLog.all()).map((x) => x.id).sort()).toEqual(['routine:wash', 'settings']);
    expect(await repos.hairShelf.get('hs1')).toBeDefined();
    // goals are hers and stay; experiments and their ticks are history and go
    expect(await repos.goals.get('goal1')).toBeDefined();
    expect(await repos.experiments.all()).toEqual([]);
    expect((await repos.inventory.get('inv1'))?.history).toBeUndefined();
    const p = await repos.profile.getMain();
    expect(p?.heightCm).toBe(168); expect(p?.allergies).toEqual(['nuts']); expect(p?.pregnancyMode).toBe('off');
    const s = useSettings.getState();
    expect([s.theme, s.textSize, s.waterGoalGlasses, s.pregnancy]).toEqual(['light', 'default', null, 'off']);
  });

  it('a restart from another device removes only what is older than it, with deletes stamped at the restart time', async () => {
    await enableTracking('lap00001');
    await fill();
    const at = Date.now() + 50;
    await new Promise((res) => setTimeout(res, 120));
    await repos.waterLog.put({ id: 'after', date: '2026-11-10', ml: 100 } as never); // made after the restart: kept
    await repos.settings.put({ id: 'restart:at', value: { at } } as never, { silent: true }); // the marker arrived from the phone
    const { followRestart } = await r();
    expect(await followRestart()).toBe(true);
    expect((await repos.waterLog.all()).map((x) => x.id)).toEqual(['after']);
    const tomb = (await getRec('waterLog', 'w1'))!;
    expect(tomb.t).toBe(1);
    expect(parseHlc(tomb.h)!.wall).toBe(at);          // beats every older edit, loses to anything newer elsewhere
    expect(await repos.routines.get('mine')).toBeDefined();
    expect(await repos.shoppingList.get('buy1')).toBeDefined();
    expect(await followRestart()).toBe(false);        // carried out once
  });

  it('a look reset that cannot be saved (storage full) still marks the restart done, so it never runs again on every pull', async () => {
    await fill();
    const at = Date.now() + 50;
    await new Promise((res) => setTimeout(res, 120));
    await repos.settings.put({ id: 'restart:at', value: { at } } as never, { silent: true });
    const real = useSettings.setState;
    useSettings.setState = (() => { throw new Error('QuotaExceededError'); }) as never;
    try {
      const { followRestart } = await r();
      expect(await followRestart()).toBe(true);
      expect(await repos.waterLog.all()).toEqual([]);   // the data part ran
      expect(await followRestart()).toBe(false);        // and is marked done
      expect((await repos.profile.getMain())?.pregnancyMode).toBe('off');
    } finally { useSettings.setState = real; }
  });

  it('the restarting device re-sends kept log records stamped after the restart, so an older app version that deletes them loses', async () => {
    await enableTracking('lap00001');
    await fill();
    await new Promise((res) => setTimeout(res, 5));
    const at = Date.now();
    const { restartEverywhere } = await r();
    await restartEverywhere(at);
    expect(await repos.skinLog.get('routine:am')).toBeDefined();
    const h = (await getRec('skinLog', 'routine:am'))!.h;
    expect(parseHlc(h)!.wall).toBe(at + 1);
    expect(h > formatHlc({ wall: at, counter: 0xffff }, 'zzzzzzzz')).toBe(true); // an old build's delete, stamped at the restart time
  });
});
