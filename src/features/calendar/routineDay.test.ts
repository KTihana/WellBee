import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document = { documentElement: {} }; }); // the i18n module sets <html lang>
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { routineTarget, sectionPath } from './routineTarget.ts';
import { tapStep as skinTap, stepsId } from '../skincare/actions.ts';
import { tickExercise } from '../fitness/actions.ts';
import { dayStatus, rowsOf, tickAction } from '../fitness/exerciseRows.ts';

const item = (id: string, type = 'custom', routineId?: string) => ({ id, type, routineId }) as never;
const withSteps = { kind: 'custom', steps: [{ id: 's', title: 'Stretch' }] } as never;

describe('which Calendar item opens which routine sheet', () => {
  it('skin Morning / Evening, hair wash days and teeth slots open their section\'s steps', () => {
    expect(routineTarget(item('skin-am', 'skincare'))).toEqual({ kind: 'skin', when: 'am' });
    expect(routineTarget(item('custom-1', 'skincare', 'morning'))).toEqual({ kind: 'skin', when: 'am' });
    expect(routineTarget({ id: 'custom-2', type: 'skincare', title: 'Morning skincare' } as never)).toEqual({ kind: 'skin', when: 'am' });
    expect(routineTarget(item('skin-pm', 'skincare'))).toEqual({ kind: 'skin', when: 'pm' });
    expect(routineTarget(item('custom-3', 'skincare', 'evening'))).toEqual({ kind: 'skin', when: 'pm' });
    expect(routineTarget({ id: 'custom-4', type: 'skincare', title: 'Večernja njega lica' } as never)).toEqual({ kind: 'skin', when: 'pm' });
    expect(routineTarget(item('hair-care', 'haircare'))).toEqual({ kind: 'hair' });
    expect(routineTarget(item('hairwash:2026-11-09:x', 'haircare'))).toEqual({ kind: 'hair' });
    expect(routineTarget(item('teeth:2026-11-09:mid', 'custom'))).toEqual({ kind: 'teeth', slot: 'mid' });
  });
  it('a workout routine shows its exercises; another routine with steps (wind-down) lists them', () => {
    expect(routineTarget(item('w1', 'workout', 'r1'), { kind: 'workout', steps: [{ id: 'a', title: 'Squat' }] } as never)).toEqual({ kind: 'fitness', routineId: 'r1' });
    expect(routineTarget(item('w2', 'custom', 'r2'), withSteps)).toEqual({ kind: 'steps', routineId: 'r2' });
  });
  it('one-off events, check-ups and routines without steps keep the plain sheet', () => {
    expect(routineTarget(item('e1', 'custom'))).toBeNull();
    expect(routineTarget(item('c1', 'checkup'))).toBeNull();
    expect(routineTarget(item('teeth-new:2026-11-09:p', 'custom'))).toBeNull();
    expect(routineTarget(item('w3', 'workout', 'r3'), { kind: 'workout', steps: [] } as never)).toBeNull();
  });
  it('"Open in ..." goes to that section, on that day where the section can show a day', () => {
    expect(sectionPath({ kind: 'skin', when: 'pm' }, '2026-11-20')).toBe('/skincare/plan?day=2026-11-20');
    expect(sectionPath({ kind: 'hair' }, '2026-11-20')).toBe('/haircare/plan?day=2026-11-20');
    expect(sectionPath({ kind: 'fitness', routineId: 'r' }, '2026-11-20')).toBe('/fitness');
  });
});

describe('ticking in the sheet is ticking in the section (same actions, same records)', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

  it('a skin step ticked from the Calendar sheet writes the section\'s own steps record and routine completion', async () => {
    const D = '2026-11-10';
    await skinTap('am', D, ['a', 'b'], 'a'); // the call RoutineDay and the section card both make
    expect((await repos.skinLog.get(stepsId(D, 'am')))?.stepsDone).toEqual(['a']);
    await skinTap('am', D, ['a', 'b'], 'b');
    expect((await repos.skinLog.get(stepsId(D, 'am')))?.stepsDone).toEqual(expect.arrayContaining(['a', 'b']));
    const rows = await logService('calendarCompletions').list(D);
    expect(rows.some((r) => r.itemId === 'skin-am' && r.status === 'done')).toBe(true); // every step ticked = the routine is done
    await skinTap('am', D, ['a', 'b'], 'a'); // unticking a step of a finished routine skips it; the routine stays finished
    expect((await repos.skinLog.get(stepsId(D, 'am')))?.stepsSkipped).toEqual(['a']);
    expect((await logService('calendarCompletions').list(D)).some((r) => r.itemId === 'skin-am' && r.status === 'done')).toBe(true);
  });

  it('an exercise ticked from the sheet is exactly the section\'s one-tap log', async () => {
    const D = '2026-11-10';
    const routine = { id: 'r1', name: 'Legs', kind: 'workout', steps: [{ id: 'x', title: 'Squat', sets: 3, reps: 8 }] } as never;
    const row = rowsOf(routine)[0];
    const expected = tickAction({ routine: { id: 'r1', name: 'Legs' }, row, day: D, on: true, workouts: [] });
    await tickExercise(routine, row, D, true, []);
    const ws = await logService('workouts').list();
    expect(ws).toHaveLength(1);
    expect(expected.kind === 'create' && ws[0]).toMatchObject({ ...(expected.kind === 'create' ? expected.data : {}) });
    expect(dayStatus(rowsOf(routine), ws as never, 'r1', D).get(row.id)?.done).toBe(true);
    await tickExercise(routine, row, D, false, ws as never);
    expect(await logService('workouts').list()).toHaveLength(0);
  });
});
