import { describe, expect, it, vi } from 'vitest';
import { toggleSkip, tickedIds } from './careDays.ts';
import { stepDays } from './skin/stepAdherence.ts';
import { skippedSpfUv } from './skin/spf.ts';
import { adherence, slotDone, skippedOn, type Tick } from './teeth.ts';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
const { default: i18n } = await import('../i18n');
const { adherenceText } = await import('./adherence.ts');
const en = i18n.getFixedT('en') as never, hr = i18n.getFixedT('hr') as never;

describe('a step left out on purpose is a choice, not a miss', () => {
  it('skip SPF and tick the rest: the routine is complete, SPF is not ticked', () => {
    const all = ['cleanse', 'moisturise', 'spf'];
    let s = toggleSkip(all, [], false, 'spf');
    expect(s).toEqual({ stored: [], skipped: ['spf'], complete: false });
    s = { ...s, ...{ stored: ['cleanse', 'moisturise'] } };
    const more = toggleSkip(all, ['cleanse'], false, 'spf');
    expect(more.complete).toBe(false);
    const done = toggleSkip(all, ['cleanse', 'moisturise'], false, 'spf');
    expect(done).toEqual({ stored: ['cleanse', 'moisturise'], skipped: ['spf'], complete: true });
    expect([...tickedIds(all, done.stored, done.complete, done.skipped)]).toEqual(['cleanse', 'moisturise']);
    // the same control takes the skip back
    expect(toggleSkip(all, done.stored, done.complete, 'spf', done.skipped)).toEqual({ stored: ['cleanse', 'moisturise', 'spf'], skipped: [], complete: true });
    void s;
  });
  it('the days left out leave the denominator, and the report says so (EN and HR)', () => {
    // since 1 Nov to 13 Nov = 13 days; 9 done, 2 left out on purpose: 9 of 11
    expect(adherenceText(9, '2026-11-01', '2026-11-13', en, 'en', 2)).toBe('9 of 11 days (since 1 Nov 2026) (2 days left out on purpose, not counted)');
    expect(adherenceText(11, '2026-11-01', '2026-11-13', en, 'en', 2)).toBe('every day since 1 Nov 2026 (2 days left out on purpose, not counted)');
    expect(adherenceText(9, '2026-11-01', '2026-11-13', hr, 'hr', 2)).toContain('9 od 11 dana');
    expect(adherenceText(9, '2026-11-01', '2026-11-13', hr, 'hr', 2)).toContain('2 dana namjerno izostavljena');
    expect(adherenceText(0, '2026-11-12', '2026-11-13', en, 'en', 2)).toBeNull(); // every tracked day left out: no line
    expect(adherenceText(9, '2026-11-01', '2026-11-13', en, 'en')).toBe('9 of 13 days (since 1 Nov 2026)'); // unchanged without skips
  });
  it('sunscreen days: done, left out on purpose, and a finished routine that skipped SPF', () => {
    const ids = new Set(['spf-1', 'spf']);
    const recs = [
      { date: '2026-11-10', when: 'am', stepsDone: ['spf-1'] },
      { date: '2026-11-11', when: 'am', stepsDone: ['cleanse'], stepsSkipped: ['spf-1'] },
      { date: '2026-11-12', when: 'am', stepsDone: ['cleanse'], stepsSkipped: ['spf-1'] },
    ];
    const comps = [{ itemId: 'skin-am', date: '2026-11-11', status: 'done' }, { itemId: 'skin-am', date: '2026-11-13', status: 'done' }];
    expect(stepDays(recs, comps, ids, 'am', { from: '2026-11-01', to: '2026-11-13' })).toEqual({ done: 2, skipped: 2, since: '2026-11-10' });
  });
  it('the Calendar mark: finishing with SPF skipped still writes the routine as done (see skipFinish.test.ts); teeth slots count too', () => {
    const steps = ['brush', 'interdental'] as const;
    const ticked = new Set(['am:brush']);
    expect(slotDone(steps, ticked, 'am')).toBe(false);
    expect(slotDone(steps, ticked, 'am', new Set(['am:interdental']))).toBe(true);
    expect(slotDone(steps, new Set(), 'am', new Set(['am:brush', 'am:interdental']))).toBe(false);
  });
  it('teeth adherence: a day a step was left out is counted apart, not as done and not as missed', () => {
    const ticks: Tick[] = [{ date: '2026-11-10', at: 'x', step: 'brush', slot: 'am' }];
    const skips = [{ date: '2026-11-11', slot: 'pm' as const, step: 'interdental' as const }, { date: '2026-11-10', slot: 'am' as const, step: 'brush' as const }];
    const a = adherence(ticks, '2026-11-01', '2026-11-13', skips);
    expect(a.brush).toBe(1);
    expect(a.skipped.interdental).toBe(1);
    expect(a.skipped.brush).toBe(0); // it was done that day anyway
    expect(skippedOn(skips, '2026-11-11').has('pm:interdental')).toBe(true);
  });
  it('the UV line under a skipped SPF appears only at UV 3 or higher', () => {
    expect(skippedSpfUv(true, 4)).toBe(4);
    expect(skippedSpfUv(true, 2.6)).toBe(3);
    expect(skippedSpfUv(true, 2.4)).toBeNull();
    expect(skippedSpfUv(false, 8)).toBeNull();
    expect(skippedSpfUv(true, undefined)).toBeNull();
  });
});
