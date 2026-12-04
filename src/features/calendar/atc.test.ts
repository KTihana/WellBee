import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; });
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { activeItemFor } from '../../lib/routines.ts';
import { dayKey } from '../water/water.ts';
import { createRoutine, putOnCalendar, takeOffCalendar } from './routines.ts';
import { SUGGESTIONS, openSuggestions, suggestionId, useSuggestion } from './suggestions.tsx';
import { whenText, type WhenLabels } from './when.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

const L: WhenLabels = { wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], daily: 'Every day', every: (n) => `Every ${n} days`, day: (d) => `on ${d}`, perWeek: (n) => `${n}x`, monthly: 'Monthly' };
const active = async (id: string) => activeItemFor(await logService('calendarItems').list(), id, dayKey());

describe('whenText', () => {
  it('says the days in plain words', () => {
    expect(whenText({ kind: 'weekdays', startDate: '2026-11-09', days: [5, 1, 3] }, '18:00', undefined, L)).toBe('Mon, Wed, Fri · 18:00');
    expect(whenText({ kind: 'everyNDays', startDate: '2026-11-09', interval: 1 }, undefined, undefined, L)).toBe('Every day');
    expect(whenText({ kind: 'once', startDate: '2026-11-23' }, undefined, undefined, L)).toBe('on 2026-11-23');
    expect(whenText({ kind: 'perWeek', startDate: '2026-11-09', count: 3 }, '07:00', undefined, L)).toBe('Tue, Thu, Sat · 07:00');
    expect(whenText({ kind: 'none' }, undefined, '2026-11-12', L)).toBe('on 2026-11-12');
  });
});

describe('add to calendar toggles and survives a reload', () => {
  it('add, state from the store, remove, add again', async () => {
    const r = (await createRoutine({ kind: 'custom', name: 'Walk', steps: [], defaultTime: '18:00', defaultRepeat: { kind: 'weekdays', days: [2, 4] }, source: 'wellbee' }))!;
    expect(await active(r.id)).toBeUndefined();
    const item = (await putOnCalendar(r, dayKey(), L))!;
    expect((await active(r.id))?.id).toBe(item.id); // state read from the store, as after a reload
    await takeOffCalendar(item);
    expect(await active(r.id)).toBeUndefined();
    await putOnCalendar(r, dayKey(), L);
    expect(await active(r.id)).toBeDefined();
  });
});

describe('suggestions', () => {
  it('are offered until used, then hidden; using puts them on the calendar once', async () => {
    expect(openSuggestions([]).length).toBe(SUGGESTIONS.length);
    await useSuggestion(SUGGESTIONS[0], L);
    const routines = await logService('routines').list();
    expect(routines.map((x) => x.id)).toContain(suggestionId(SUGGESTIONS[0].key));
    expect(openSuggestions(routines).map((s) => s.key)).not.toContain(SUGGESTIONS[0].key);
    expect(await active(suggestionId(SUGGESTIONS[0].key))).toBeDefined();
  });
  it('nothing is on the calendar before "Use this"', async () => {
    expect(await logService('calendarItems').list()).toHaveLength(0);
  });
});
