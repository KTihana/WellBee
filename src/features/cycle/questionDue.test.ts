import { describe, expect, it } from 'vitest';
import { buildModel, periodStatus } from '../../lib/cycle.ts';
import { questionDue } from './questionDue.ts';

const hist = [{ start: '2026-01-01', end: '2026-01-05' }, { start: '2026-01-29', end: '2026-02-02' }, { start: '2026-02-26', end: '2026-03-02' }]; // next start: 26 Mar
const due = (today: string, extra: { start: string; end?: string }[] = [], paused = false) => questionDue(periodStatus(buildModel([...hist, ...extra], today)), paused);

describe('flow and cramps question: when it shows', () => {
  it('is hidden most of the month', () => {
    expect(due('2026-03-08')).toBe(false);
    expect(due('2026-03-23')).toBe(false);
  });
  it('shows the 2 days before the predicted start, on the day, and a few days late', () => {
    expect(due('2026-03-24')).toBe(true);
    expect(due('2026-03-25')).toBe(true);
    expect(due('2026-03-26')).toBe(true);
    expect(due('2026-03-30')).toBe(true);
    expect(due('2026-04-05')).toBe(false); // long overdue: stop asking
  });
  it('shows on every logged period day, and keeps asking until the period is marked ended', () => {
    expect(due('2026-03-27', [{ start: '2026-03-26' }])).toBe(true);
    expect(due('2026-04-04', [{ start: '2026-03-26' }])).toBe(true); // no end logged: still open
    expect(due('2026-03-30', [{ start: '2026-03-26', end: '2026-03-30' }])).toBe(true);
    expect(due('2026-03-31', [{ start: '2026-03-26', end: '2026-03-30' }])).toBe(false);
  });
  it('is silent with no history or while pregnancy mode pauses tracking', () => {
    expect(questionDue(periodStatus(buildModel([], '2026-03-26')), false)).toBe(false);
    expect(due('2026-03-26', [], true)).toBe(false);
  });
});
