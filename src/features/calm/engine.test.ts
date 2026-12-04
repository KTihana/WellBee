import { describe, expect, it } from 'vitest';
import { cycleSec, MIN_SCALE, phaseAt, sessionAt, totalMs } from './engine.ts';

describe('breathing pattern timing', () => {
  it('cycle lengths', () => { expect(cycleSec('calm')).toBe(10); expect(cycleSec('box')).toBe(16); expect(cycleSec('sigh')).toBe(9); });

  it('calm: 5 s in then 5 s out, counting down', () => {
    expect(phaseAt('calm', 0)).toMatchObject({ index: 0, secLeft: 5, cycle: 0 });
    expect(phaseAt('calm', 0).phase.kind).toBe('in');
    expect(phaseAt('calm', 4900).secLeft).toBe(1);
    const out = phaseAt('calm', 5000);
    expect(out.phase.kind).toBe('out'); expect(out.secLeft).toBe(5); expect(out.progress).toBe(0);
    expect(phaseAt('calm', 10_000)).toMatchObject({ cycle: 1, index: 0, secLeft: 5 });
  });

  it('box: in, hold, out, hold at 4 s each', () => {
    expect([0, 4000, 8000, 12_000, 16_000].map((t) => phaseAt('box', t).phase.kind)).toEqual(['in', 'hold', 'out', 'hold', 'in']);
    const h = phaseAt('box', 4000).phase; expect(h.from).toBe(1); expect(h.to).toBe(1);
    const h2 = phaseAt('box', 12_000).phase; expect(h2.from).toBe(MIN_SCALE); expect(h2.to).toBe(MIN_SCALE);
  });

  it('sigh: double inhale 2 s + 1 s, long exhale 6 s', () => {
    expect([0, 1999, 2000, 2999, 3000, 8999, 9000].map((t) => phaseAt('sigh', t).phase.kind)).toEqual(['in', 'in', 'in2', 'in2', 'out', 'out', 'in']);
    expect(phaseAt('sigh', 3000).secLeft).toBe(6);
  });

  it('the circle never jumps: each phase starts where the previous one ended', () => {
    for (const id of ['calm', 'box', 'sigh'] as const) {
      const n = Math.round(cycleSec(id) * 2);
      for (let k = 0; k < n; k++) {
        const a = phaseAt(id, k * 500 + 100).phase, b = phaseAt(id, ((k + 1) * 500) % (cycleSec(id) * 1000) + 100).phase;
        if (a !== b) expect(b.from).toBeCloseTo(a.to);
      }
    }
  });

  it('sessions run whole cycles, rounded up from the chosen minutes', () => {
    expect(totalMs('calm', 1)).toBe(60_000);
    expect(totalMs('box', 1)).toBe(64_000);
    expect(totalMs('sigh', 1)).toBe(63_000);
    expect(totalMs('calm', 3)).toBe(180_000);
  });

  it('done only once the whole session has elapsed', () => {
    expect(sessionAt('box', 1, 63_999).done).toBe(false);
    expect(sessionAt('box', 1, 63_999).remainingMs).toBe(1);
    const end = sessionAt('box', 1, 64_000);
    expect(end.done).toBe(true); expect(end.remainingMs).toBe(0);
    expect(sessionAt('calm', 1, 0).done).toBe(false);
  });
});
