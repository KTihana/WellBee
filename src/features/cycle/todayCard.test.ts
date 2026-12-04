import { describe, expect, it } from 'vitest';
import { buildModel, periodStatus } from '../../lib/cycle.ts';
import { periodCardKind } from './todayCard.ts';

const hist = [{ start: '2026-01-01', end: '2026-01-05' }, { start: '2026-01-29', end: '2026-02-02' }, { start: '2026-02-26', end: '2026-03-02' }]; // next: 26 Mar
const kind = (today: string, dismissed: string | null = null, extra: typeof hist = []) => periodCardKind(periodStatus(buildModel([...hist, ...extra], today)), today, dismissed);

describe('Today period card', () => {
  it('stays away until 2 days before the predicted start', () => {
    expect(kind('2026-03-10')).toBeNull();
    expect(kind('2026-03-23')).toBeNull();
    expect(kind('2026-03-24')).toBe('prompt');
    expect(kind('2026-03-26')).toBe('prompt');
    expect(kind('2026-03-30')).toBe('prompt'); // late, still not logged
  });
  it('"Not yet" hides it for that day only', () => {
    expect(kind('2026-03-25', '2026-03-25')).toBeNull();
    expect(kind('2026-03-26', '2026-03-25')).toBe('prompt');
  });
  it('becomes the daily log once the start is logged, until the period is over', () => {
    expect(kind('2026-03-26', null, [{ start: '2026-03-26' }] as never)).toBe('log');
    expect(kind('2026-03-28', '2026-03-28', [{ start: '2026-03-26' }] as never)).toBe('log');
    expect(kind('2026-04-02', null, [{ start: '2026-03-26', end: '2026-03-30' }] as never)).toBeNull();
  });
  it('gives up after two weeks late, and is silent with no history or when paused', () => {
    expect(kind('2026-04-10')).toBeNull();
    expect(periodCardKind({ kind: 'none' }, '2026-03-10', null)).toBeNull();
    expect(periodCardKind({ kind: 'today' }, '2026-03-26', null, true)).toBeNull();
  });
});
