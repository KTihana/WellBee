import { describe, expect, it } from 'vitest';
import type { SleepEntry } from '../../lib/db/entities.ts';
import { nightMinutes, usualTimes } from '../../lib/sleep.ts';
import { nightLabel } from './format.ts';

const t = ((k: string, o: { from: string; to: string }) => `${k}:${o.from}>${o.to}`) as never;
const night = (date: string, bedTime: string, wakeTime: string): SleepEntry => ({ id: date, date, bedTime, wakeTime, createdAt: date } as SleepEntry);

describe('sleep time entry', () => {
  it('names the night by the morning it ends on', () => {
    expect(nightLabel(t, 'en', '2026-11-12', '2026-11-12')).toBe('sleep.nightLast:Wed>Thu');
    expect(nightLabel(t, 'en', '2026-11-10', '2026-11-12')).toBe('sleep.nightOf:Mon>Tue');
  });
  it('pre-fills the median of recent nights, even when bedtimes straddle midnight', () => {
    const rows = [night('2026-11-10', '23:30', '07:00'), night('2026-11-09', '00:15', '07:30'), night('2026-11-08', '23:45', '07:15'), night('2026-11-07', '23:30', '07:00')];
    expect(usualTimes(rows, {}, '2026-11-12')).toMatchObject({ bed: '23:40', wake: '07:10' });
  });
  it('without history the sleep goal before the wake time sets the bedtime; a profile bedtime wins', () => {
    expect(usualTimes([], { wakeTime: '06:30' }, undefined, 450)).toMatchObject({ bed: '23:00', wake: '06:30', from: 'profile' });
    expect(usualTimes([], { bedTime: '22:00', wakeTime: '06:30' }, undefined, 450).bed).toBe('22:00');
  });
  it('crossing midnight is automatic and stored in the same shape', () => {
    expect(nightMinutes('2026-11-13', '23:30', '07:15')).toBe(465);
    expect(nightMinutes('2026-11-13', '00:30', '07:00')).toBe(390);
  });
  it('clock-change nights are 7 h and 9 h of real time (Zagreb)', () => {
    expect(nightMinutes('2027-03-28', '23:00', '07:00', 'Europe/Zagreb')).toBe(420);
    expect(nightMinutes('2026-10-25', '23:00', '07:00', 'Europe/Zagreb')).toBe(540);
  });
});
