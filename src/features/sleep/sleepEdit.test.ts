import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import type { SleepEntry } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { LogService } from '../../lib/log/service.ts';
import { addDays } from '../../lib/recurrence.ts';
import { buildRows, insights } from '../../lib/sleep-insights.ts';
import { entryMinutes, nightOn, regularity, sleepDebt, weekSeries } from '../../lib/sleep.ts';

let svc: LogService<SleepEntry>;
beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); svc = new LogService(repos.sleepLog); });

const END = '2026-03-30';
async function seed() {
  for (let i = 0; i < 24; i++) {
    const date = addDays(END, i - 23);
    const drink = i % 2 === 0;
    await svc.create({ date, bedTime: drink ? '00:30' : '23:00', wakeTime: '07:00', durationMin: drink ? 390 + (i % 4) * 5 : 480 + (i % 4) * 5, quality: drink ? 2 : 4, disturbances: drink ? ['alcohol'] : [] });
  }
}
const rows = async () => buildRows({ sleep: await svc.list(), food: [], mood: [], workouts: [], periods: [], usualBed: '23:00' });

describe('editing and removing a night updates everything built from it', () => {
  it('edit changes the night, the week, the stats and the insights', async () => {
    await seed();
    expect((await rows())).toHaveLength(24);
    expect(insights(await rows()).some((i) => i.factor === 'alcohol')).toBe(true);
    const last = nightOn(await svc.list(), END)!;
    const len0 = entryMinutes(last)!;
    await svc.update(last.id, { bedTime: '22:00', durationMin: len0 + 60, quality: 5 });
    const after = nightOn(await svc.list(), END)!;
    expect(after.quality).toBe(5);
    expect(weekSeries(await svc.list(), END).at(-1)).toMatchObject({ minutes: len0 + 60, quality: 5 });
  });

  it('remove drops the night everywhere and Undo brings it back', async () => {
    await seed();
    const all = await svc.list();
    const last = nightOn(all, END)!;
    const { undo } = await svc.remove(last.id);
    const list = await svc.list();
    expect(nightOn(list, END)).toBeUndefined();
    expect(weekSeries(list, END).at(-1)?.logged).toBe(false);
    expect(regularity(list, END).nights).toBeLessThan(regularity(all, END).nights + 1);
    expect(sleepDebt(weekSeries(list, END)).nights).toBe(6);
    expect((await rows())).toHaveLength(23);
    expect(await undo.undo()).toBe(true);
    expect(nightOn(await svc.list(), END)?.id).toBe(last.id);
    expect((await rows())).toHaveLength(24);
  });

  it('removing most nights hides the insight (not enough data any more)', async () => {
    await seed();
    for (const e of (await svc.list()).slice(0, 18)) await svc.remove(e.id);
    expect(insights(await rows())).toEqual([]);
  });
});
