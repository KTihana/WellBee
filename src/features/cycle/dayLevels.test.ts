import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; }); // the shared log layer pulls in i18n, which sets <html lang>
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { setCramps, setFlowAnswer, setFlowColour, toggleSymptom } from './actions.ts';
import { crampsOf, dayLogged, flowAnswerOf, flowPatch } from './dayLevels.ts';

describe('reading a day', () => {
  it('maps stored flow to the five answers; older "very heavy" reads as heavy', () => {
    expect(flowAnswerOf(undefined)).toBeUndefined();
    expect(flowAnswerOf({ symptoms: [] })).toBeUndefined();
    expect(flowAnswerOf({ symptoms: [], flowNone: true })).toBe('none');
    expect(flowAnswerOf({ symptoms: [], flow: 0 })).toBe('spot');
    expect([1, 2, 3, 4].map((flow) => flowAnswerOf({ symptoms: [], flow: flow as 1 }))).toEqual(['light', 'medium', 'heavy', 'heavy']);
  });
  it('flowPatch keeps flow and "none" exclusive', () => {
    expect(flowPatch('none')).toEqual({ flow: undefined, flowNone: true });
    expect(flowPatch('medium')).toEqual({ flow: 2, flowNone: undefined });
    expect(flowPatch('spot').flow).toBe(0);
  });
  it('old cramps symptom reads as moderate; a stored level wins', () => {
    expect(crampsOf({ symptoms: ['cramps'] })).toBe(2);
    expect(crampsOf({ symptoms: ['cramps'], cramps: 4 })).toBe(4);
    expect(crampsOf({ symptoms: [], cramps: 0 })).toBe(0);
    expect(crampsOf({ symptoms: [] })).toBeUndefined();
  });
  it('a day with only "none" or "no cramps" still counts as logged', () => {
    expect(dayLogged({ symptoms: [], flowNone: true })).toBe(true);
    expect(dayLogged({ symptoms: [], cramps: 0 })).toBe(true);
    expect(dayLogged({ symptoms: [] })).toBe(false);
  });
});

describe('saving the daily answers', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
  const rows = () => logService('cycleDays').list();

  it('one tap saves on that day only; other days are never touched', async () => {
    await setFlowAnswer('2026-03-26', 'medium');
    await setCramps('2026-03-26', 3);
    await setFlowAnswer('2026-03-27', 'spot');
    const all = await rows();
    expect(all).toHaveLength(2);
    expect(all.find((d) => d.date === '2026-03-26')).toMatchObject({ flow: 2, cramps: 3 });
    expect(all.find((d) => d.date === '2026-03-27')).toMatchObject({ flow: 0 });
    expect(all.find((d) => d.date === '2026-03-27')?.cramps).toBeUndefined();
  });
  it('tapping another answer changes it; the same answer again clears it', async () => {
    await setFlowAnswer('2026-03-26', 'light');
    await setFlowAnswer('2026-03-26', 'heavy');
    expect((await rows())[0].flow).toBe(3);
    await setFlowAnswer('2026-03-26', 'none');
    expect((await rows())[0]).toMatchObject({ flowNone: true });
    expect((await rows())[0].flow).toBeUndefined();
    await setFlowAnswer('2026-03-26', 'none');
    expect(flowAnswerOf((await rows())[0])).toBeUndefined();
    await setCramps('2026-03-26', 0);
    expect((await rows())[0].cramps).toBe(0); // "none" is an answer
    await setCramps('2026-03-26', 0);
    expect(crampsOf((await rows())[0])).toBeUndefined();
  });
  it('colour needs flow, is per day, and goes away with the flow', async () => {
    await setFlowColour('2026-03-26', 'dark'); // no flow yet: ignored
    expect(await rows()).toHaveLength(0);
    await setFlowAnswer('2026-03-26', 'medium');
    await setFlowAnswer('2026-03-27', 'light');
    await setFlowColour('2026-03-26', 'dark');
    await setFlowColour('2026-03-27', 'pink');
    const get = async (d: string) => (await rows()).find((r) => r.date === d)!;
    expect((await get('2026-03-26')).flowColour).toBe('dark');
    expect((await get('2026-03-27')).flowColour).toBe('pink');
    await setFlowColour('2026-03-26', 'brown');
    expect((await get('2026-03-26')).flowColour).toBe('brown');
    expect((await get('2026-03-27')).flowColour).toBe('pink'); // other days untouched
    await setFlowAnswer('2026-03-26', 'heavy');
    expect((await get('2026-03-26')).flowColour).toBe('brown'); // changing the amount keeps the colour
    await setFlowColour('2026-03-26', 'brown');
    expect((await get('2026-03-26')).flowColour).toBeUndefined(); // same again clears
    await setFlowColour('2026-03-26', 'grey');
    await setFlowAnswer('2026-03-26', 'none');
    expect((await get('2026-03-26')).flowColour).toBeUndefined();
  });
  it('keeps symptoms, and an old cramps tick turns into the level', async () => {
    await toggleSymptom('2026-03-26', 'cramps');
    await toggleSymptom('2026-03-26', 'headache');
    expect(crampsOf((await rows())[0])).toBe(2);
    await setCramps('2026-03-26', 4);
    expect((await rows())[0]).toMatchObject({ cramps: 4, symptoms: ['headache'] });
  });
});
