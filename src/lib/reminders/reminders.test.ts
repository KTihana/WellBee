import { beforeEach, describe, expect, it, vi } from 'vitest';
import { occurrencesInRange } from '../calendar.ts';
import type { CalendarCompletion, CalendarItem } from '../db/entities.ts';
import { GRACE_MS, dueReminders, localMs, markFired, nextFireAt, planReminders } from './core.ts';
import type { ReminderBackend, ReminderPermission } from './backend.ts';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
const base = { createdAt: '', updatedAt: '' };
const item = (o: Partial<CalendarItem> = {}): CalendarItem => ({ id: 'a', title: 'Walk', type: 'workout', time: '18:00', remindMin: 10, recurrence: { kind: 'once', startDate: '2026-11-10' }, ...base, ...o });
const row = (o: Partial<CalendarCompletion>): CalendarCompletion => ({ id: 'c', itemId: 'a', date: '2026-11-10', status: 'done', ...base, ...o });
const plan = (items: CalendarItem[], rows: CalendarCompletion[], now: number, fired: Set<string> = new Set()) => planReminders(occurrencesInRange(items, rows, '2026-11-08', '2026-11-20'), now, fired);
const at = (d: string, t: string) => localMs(d, t);

describe('planReminders', () => {
  it('fires at time / 10 / 30 min before', () => {
    for (const [m, off] of [[0, 0], [10, 10], [30, 30]] as const) {
      const [r] = plan([item({ remindMin: m })], [], at('2026-11-09', '12:00'));
      expect(r.fireAt).toBe(at('2026-11-10', '18:00') - off * 60_000);
    }
  });
  it('no reminder without remindMin or without a time', () => {
    expect(plan([item({ remindMin: undefined })], [], 0)).toHaveLength(0);
    expect(plan([item({ time: undefined })], [], 0)).toHaveLength(0);
  });
  it('done and skipped occurrences do not fire', () => {
    expect(plan([item()], [row({ status: 'done' })], 0)).toHaveLength(0);
    expect(plan([item()], [row({ status: 'skipped' })], 0)).toHaveLength(0);
  });
  it('a moved day fires at the moved date', () => {
    const [r] = plan([item()], [row({ status: 'moved', movedTo: '2026-11-12' })], 0);
    expect(r.date).toBe('2026-11-12');
    expect(r.fireAt).toBe(at('2026-11-12', '17:50'));
  });
  it('an "only this day" time override fires at the new time; a moved-and-done day does not fire', () => {
    const [r] = plan([item()], [row({ status: 'moved', movedTo: '2026-11-10', override: { time: '19:30' } })], 0);
    expect(r.time).toBe('19:30');
    expect(r.fireAt).toBe(at('2026-11-10', '19:20'));
    expect(plan([item()], [row({ status: 'moved', movedTo: '2026-11-10', movedStatus: 'done', override: { time: '19:30' } })], 0)).toHaveLength(0);
  });
  it('repeating series gives one reminder per day, sorted', () => {
    const rec = { kind: 'everyNDays' as const, startDate: '2026-11-09', interval: 1 };
    const p = plan([item({ recurrence: rec })], [row({ date: '2026-11-10', status: 'skipped' })], at('2026-11-09', '10:00'));
    expect(p.map((r) => r.date).slice(0, 3)).toEqual(['2026-11-09', '2026-11-11', '2026-11-12']);
  });
  it('stale reminders (past the grace window) are dropped, recent misses still fire', () => {
    const ev = at('2026-11-10', '18:00');
    expect(plan([item()], [], ev + GRACE_MS - 1)).toHaveLength(1);
    expect(plan([item()], [], ev + GRACE_MS + 1)).toHaveLength(0);
  });
  it('never fires twice: fired ids are skipped, a changed time reminds again', () => {
    const now = at('2026-11-10', '17:55');
    const [r] = plan([item()], [], now);
    expect(dueReminders([r], now)).toHaveLength(1);
    expect(plan([item()], [], now, new Set([r.id]))).toHaveLength(0);
    const moved = plan([item()], [row({ status: 'moved', movedTo: '2026-11-10', override: { time: '20:00' } })], now, new Set([r.id]));
    expect(moved).toHaveLength(1);
  });
  it('due vs next', () => {
    const now = at('2026-11-10', '17:55');
    const rec = { kind: 'everyNDays' as const, startDate: '2026-11-10', interval: 1 };
    const p = plan([item({ recurrence: rec })], [], now);
    expect(dueReminders(p, now)).toHaveLength(1);
    expect(nextFireAt(p, now)).toBe(at('2026-11-11', '17:50'));
  });
});

describe('markFired', () => {
  it('records ids and drops old entries', () => {
    const now = 10 * 24 * 3600_000;
    const rec = markFired({ old: 0, recent: now - 1000 }, ['x'], now);
    expect(rec).toEqual({ recent: now - 1000, x: now });
  });
});

describe('permission handling', () => {
  const fake = (p: ReminderPermission, after: ReminderPermission = p): ReminderBackend & { asked: number } => {
    let cur = p; const b = { asked: 0, id: 'web' as const, permission: () => cur, request: async () => { b.asked++; cur = after; return cur; }, sync: async () => [] };
    return b;
  };
  beforeEach(() => { vi.resetModules(); });
  it('asks once when undecided and turns the master switch on when granted', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    const { ensureReminders } = await import('./permission.ts');
    const { useSettings } = await import('../../store/settings.ts');
    const b = fake('default', 'granted');
    expect(await ensureReminders(b)).toBe('granted');
    expect(b.asked).toBe(1);
    expect(useSettings.getState().remindersOn).toBe(true);
  });
  it('denied and unsupported leave the master switch off and never prompt again', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    const { ensureReminders } = await import('./permission.ts');
    const { useSettings } = await import('../../store/settings.ts');
    for (const p of ['denied', 'unsupported'] as const) {
      const b = fake(p);
      expect(await ensureReminders(b)).toBe(p);
      expect(b.asked).toBe(0);
    }
    expect(useSettings.getState().remindersOn).toBe(false);
  });
  it('web permission: unsupported without the API or without a secure context', async () => {
    const { webPermission } = await import('./web.ts');
    expect(webPermission({})).toBe('unsupported');
    expect(webPermission({ Notification: { permission: 'granted' } as never, isSecureContext: false })).toBe('unsupported');
    expect(webPermission({ Notification: { permission: 'denied' } as never, isSecureContext: true })).toBe('denied');
  });
});
