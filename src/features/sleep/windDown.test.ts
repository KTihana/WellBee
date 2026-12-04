import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; });
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { activeItemFor } from '../../lib/routines.ts';
import { createRoutine, putOnCalendar, takeOffCalendar } from '../calendar/routines.ts';
import { dayKey } from '../water/water.ts';
import { windDownDraft } from './windDown.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

const active = async (id: string) => activeItemFor(await logService('calendarItems').list(), id, dayKey());

describe('wind-down on the calendar is a toggle', () => {
  it('add, remove in place (routine kept), add again', async () => {
    const r = (await createRoutine(windDownDraft('22:00', {}), { putOnCalendar: true }))!;
    const first = (await active(r.id))!;
    expect(first.time).toBe('22:00');
    await takeOffCalendar(first);
    expect(await active(r.id)).toBeUndefined();
    expect((await logService('routines').list()).map((x) => x.id)).toContain(r.id);
    await putOnCalendar(r);
    expect(await active(r.id)).toBeDefined();
  });
});
