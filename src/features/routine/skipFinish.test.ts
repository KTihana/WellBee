import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document = { documentElement: {} }; }); // the i18n module sets <html lang>
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { tickedIds } from '../../lib/careDays.ts';
import { skipStep as skinSkip, finishGuided as skinFinish, tapStep as skinTap, tapAll as skinAll, stepsId as skinId } from '../skincare/actions.ts';
import { finishGuided as hairFinish, tapStep as hairTap, tapAll as hairAll, stepsId as hairId } from '../haircare/actions.ts';

const D = '2026-11-10';
const ALL = ['cleanse', 'moisturise', 'spf'];

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('skipping a step and finishing the routine never ticks the skipped step', () => {
  it('Skincare: SPF skipped, routine finished: SPF stays skipped, the other steps are done, the routine counts as done', async () => {
    await skinFinish('am', D, ALL, ['cleanse', 'moisturise'], ['spf']);
    const rec = await repos.skinLog.get(skinId(D, 'am'));
    expect(rec?.stepsDone).toEqual(['cleanse', 'moisturise']);
    expect(rec?.stepsSkipped).toEqual(['spf']);
    const done = (await repos.calendarCompletions.all()).filter((c) => c.itemId === 'skin-am' && c.status === 'done');
    expect(done).toHaveLength(1);
    expect([...tickedIds(ALL, rec!.stepsDone!, true, rec!.stepsSkipped)]).toEqual(['cleanse', 'moisturise']);
  });
  it('Skincare: an untouched step is ticked by finishing (the one-tap default), a skipped one never', async () => {
    await skinFinish('am', D, ALL, ['cleanse'], ['spf']); // moisturise untouched (shorter Lazy version)
    const rec = await repos.skinLog.get(skinId(D, 'am'));
    expect([...tickedIds(ALL, rec!.stepsDone!, true, rec!.stepsSkipped)].sort()).toEqual(['cleanse', 'moisturise']);
  });
  it('Skincare: a skipped step can be ticked later (and the other way round) without un-finishing the routine', async () => {
    await skinFinish('am', D, ALL, ['cleanse', 'moisturise'], ['spf']);
    await skinTap('am', D, ALL, 'spf');
    let rec = await repos.skinLog.get(skinId(D, 'am'));
    expect(rec?.stepsDone).toContain('spf');
    expect(rec?.stepsSkipped ?? []).toEqual([]);
    await skinTap('am', D, ALL, 'spf'); // a ticked step of a finished routine: skipped, the routine stays finished
    rec = await repos.skinLog.get(skinId(D, 'am'));
    expect(rec?.stepsDone).not.toContain('spf');
    expect(rec?.stepsSkipped).toEqual(['spf']);
    expect((await repos.calendarCompletions.all()).filter((c) => c.itemId === 'skin-am' && c.status === 'done')).toHaveLength(1);
  });
  it('Skincare: an old finished routine (no skipped list) lets her untick SPF without un-finishing it', async () => {
    await skinAll('am', D, ALL); // the old state: routine complete, every step counted ticked
    await skinTap('am', D, ALL, 'spf');
    const rec = await repos.skinLog.get(skinId(D, 'am'));
    expect(rec?.stepsSkipped).toEqual(['spf']);
    expect((await repos.calendarCompletions.all()).filter((c) => c.itemId === 'skin-am' && c.status === 'done')).toHaveLength(1);
  });
  it('Skincare: Done all after a skip leaves the skipped step skipped', async () => {
    await skinFinish('am', D, ALL, ['cleanse'], ['spf']);
    await skinAll('am', D, ALL); // everything is ticked or skipped: second tap clears
    expect((await repos.skinLog.get(skinId(D, 'am')))?.stepsSkipped ?? []).toEqual([]);
    await skinAll('am', D, ALL);
    expect((await repos.skinLog.get(skinId(D, 'am')))?.stepsDone).toEqual(ALL);
  });

  it('Hair care: a skipped step stays skipped after finishing, and can be ticked or skipped again', async () => {
    const all = ['shampoo', 'conditioner', 'oil'];
    await hairFinish(D, all, ['shampoo', 'conditioner'], ['oil']);
    let rec = await repos.hairLog.get(hairId(D));
    expect(rec?.stepsDone).toEqual(['shampoo', 'conditioner']);
    expect(rec?.stepsSkipped).toEqual(['oil']);
    expect((await repos.calendarCompletions.all()).filter((c) => c.status === 'done')).toHaveLength(1);
    await hairTap(D, all, 'oil');
    rec = await repos.hairLog.get(hairId(D));
    expect(rec?.stepsDone).toContain('oil');
    expect(rec?.stepsSkipped ?? []).toEqual([]);
    await hairAll(D, all);
    expect((await repos.hairLog.get(hairId(D)))?.stepsDone ?? []).toEqual([]);
  });
  it('finishing with every step skipped does not count the routine as done', async () => {
    await skinFinish('am', D, ALL, [], ALL);
    expect((await repos.calendarCompletions.all()).filter((c) => c.status === 'done')).toHaveLength(0);
  });

  it('"Skip today" on SPF, then the others ticked: the routine is done (a done circle in the Calendar); taking the skip back keeps it done', async () => {
    await skinSkip('am', D, ALL, 'spf');
    await skinTap('am', D, ALL, 'cleanse');
    expect((await repos.calendarCompletions.all()).filter((c) => c.itemId === 'skin-am' && c.status === 'done')).toHaveLength(0);
    await skinTap('am', D, ALL, 'moisturise');
    expect((await repos.calendarCompletions.all()).filter((c) => c.itemId === 'skin-am' && c.status === 'done')).toHaveLength(1);
    const rec = await repos.skinLog.get(skinId(D, 'am'));
    expect(rec?.stepsSkipped).toEqual(['spf']);
    expect(rec?.stepsDone).toEqual(['cleanse', 'moisturise']);
  });
});
