import { describe, expect, it } from 'vitest';
import type { DateKey, SkinFeel, SkinLogEntry, SkinProduct } from '../db/entities.ts';
import { addDays } from '../recurrence.ts';
import { planNights } from './plan.ts';
import { buildRoutine } from './routine.ts';
import { suggest } from './suggest.ts';
import { inDowntime, needleDefaults, nextDue, nextNeedle, pausedThrough, rednessDue, holdNext, treatmentsOf, weeksOf } from './treatments.ts';

const P = (type: SkinProduct['type'], name: string = type, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '', updatedAt: '', name, type, ...extra });
const MON = '2026-11-02';
const HAVE = { R: true, A: true, G: true };

describe('treatments', () => {
  const log = (date: string, kind: SkinLogEntry['treatment'], id = date): SkinLogEntry => ({ id, createdAt: '', updatedAt: '', kind: 'treatment', date, treatment: kind });
  it('lists newest first and works out the pause and the next due date', () => {
    const l = treatmentsOf([log('2026-10-01', 'peel'), log('2026-11-01', 'laser'), { ...log('2026-11-02', 'facial'), kind: 'check' }]);
    expect(l.map((x) => x.kind)).toEqual(['laser', 'peel']);
    expect(pausedThrough({ date: '2026-11-01', kind: 'peel' })).toBe('2026-11-05'); // 5 days, the day itself is day 1
    expect(pausedThrough({ date: '2026-11-01', kind: 'facial' })).toBeNull();
    expect(nextDue({ date: '2026-11-01', kind: 'facial' })).toBe('2026-11-29');
    expect(nextDue({ date: '2026-11-01', kind: 'other' })).toBeNull();
  });
  it('downtime pauses every active; other nights are untouched', () => {
    const list = treatmentsOf([log('2026-11-02', 'peel')]);
    const plan = planNights({ start: MON, days: 7, have: HAVE, pause: (d) => inDowntime(list, d) });
    for (const n of plan) if (inDowntime(list, n.date)) expect(n.night).toBe('C');
    expect(plan.find((n) => n.date === '2026-11-03')?.reason).toBe('treatment'); // a Tuesday that would be an active night
    const free = planNights({ start: MON, days: 7, have: HAVE });
    expect(plan.find((n) => n.date === '2026-11-07')?.night).toBe(free.find((n) => n.date === '2026-11-07')?.night); // Saturday after the pause
  });
});

describe('microneedling', () => {
  it('defaults follow the depth; her own gap wins; the pause is longer for deeper sessions', () => {
    expect(needleDefaults(0.25)).toEqual({ downtimeDays: 2, nextWeeks: 2 });
    expect(needleDefaults(1)).toEqual({ downtimeDays: 5, nextWeeks: 6 });
    expect(needleDefaults(undefined, 'home')).toEqual({ downtimeDays: 2, nextWeeks: 2 });
    expect(pausedThrough({ date: '2026-11-01', kind: 'microneedling', depth: 1 })).toBe('2026-11-05');
    expect(nextDue({ date: '2026-11-01', kind: 'microneedling', depth: 0.5 })).toBe('2026-11-29');
    expect(weeksOf({ date: '2026-11-01', kind: 'microneedling', depth: 0.5, weeks: 3 })).toBe(3);
    expect(nextDue({ date: '2026-11-01', kind: 'microneedling', depth: 0.5, weeks: 3 })).toBe('2026-11-22');
  });
  it('actives also wait the day before the next session is due', () => {
    const l = [{ id: 'a', date: '2026-11-01', kind: 'microneedling' as const, depth: 0.5 }];
    expect(nextNeedle(l)?.due).toBe('2026-11-29');
    expect(inDowntime(l, '2026-11-28')).toBe(true); expect(inDowntime(l, '2026-11-27')).toBe(false); expect(inDowntime(l, '2026-11-03')).toBe(true);
  });
});

describe('microneedling redness', () => {
  const l = [{ id: 'a', date: '2026-11-01', kind: 'microneedling' as const }];
  it('the check is open from the session day to two days after', () => {
    expect(rednessDue(l, '2026-11-01')?.offset).toBe(0); expect(rednessDue(l, '2026-11-03')?.offset).toBe(2);
    expect(rednessDue(l, '2026-11-04')).toBeNull(); expect(rednessDue(l, '2026-10-31')).toBeNull();
  });
  it('very red on day 2 holds the next session', () => {
    expect(holdNext({ redness: { '2': 'veryRed' } })).toBe(true); expect(holdNext({ redness: { '2': 'mild' } })).toBe(false); expect(holdNext({})).toBe(false);
  });
});

describe('add-ons: body, lips and hands', () => {
  const face = [P('cleanser', 'Gel'), P('moisturiser', 'Cream')];
  const addOns = [P('moisturiser', 'Body lotion', { area: 'body', use: 'pm' }), P('moisturiser', 'Lip balm', { area: 'lips', use: 'both' }), P('moisturiser', 'Hand cream', { area: 'hands', use: 'both' })];
  it('follow the face steps; body lotion is evening only; the Lazy version has none', () => {
    const pm = buildRoutine({ when: 'pm', night: 'C', products: face, addOns });
    expect(pm.map((s) => s.key)).toEqual(['cleanse', 'moisturise', 'hands', 'lips', 'body']);
    expect(pm.filter((s) => s.addon).length).toBe(3);
    expect(buildRoutine({ when: 'am', night: 'C', products: face, addOns }).map((s) => s.key)).toEqual(['cleanse', 'moisturise', 'spf', 'hands', 'lips']);
    expect(buildRoutine({ when: 'pm', night: 'C', products: face, addOns, lazy: true }).map((s) => s.key)).toEqual(['cleanse', 'moisturise']);
    expect(buildRoutine({ when: 'pm', night: 'C', products: face, addOns, skipped: new Set(['p-Lip balm']) }).map((s) => s.key)).not.toContain('lips');
  });
});

