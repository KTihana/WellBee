import { describe, expect, it } from 'vitest';
import type { CalmEntry } from '../../lib/db/entities.ts';
import { bestExercise, FALLBACK } from './helped.ts';

const e = (kind: CalmEntry['kind'], helped: boolean | undefined, extra: Partial<CalmEntry> = {}): CalmEntry =>
  ({ id: Math.random().toString(), v: 1, createdAt: 'x', updatedAt: 'x', date: '2026-11-01', kind, durationSec: 60, helped, ...extra }) as CalmEntry;

describe('bestExercise', () => {
  it('falls back to calm 5/5 with no answers', () => {
    expect(bestExercise([])).toEqual(FALLBACK);
    expect(bestExercise([e('grounding', undefined), e('grounding', undefined)])).toEqual(FALLBACK);
  });
  it('needs two answers and more than half yes', () => {
    expect(bestExercise([e('grounding', true)])).toEqual(FALLBACK);
    expect(bestExercise([e('grounding', true), e('grounding', false)])).toEqual(FALLBACK);
    expect(bestExercise([e('grounding', true), e('grounding', true)])).toMatchObject({ kind: 'grounding', personal: true });
  });
  it('picks the best share, then more answers, and keeps breathing patterns apart', () => {
    const list = [e('grounding', true), e('grounding', true), e('breathing', true, { pattern: 'box' }), e('breathing', true, { pattern: 'box' }), e('breathing', true, { pattern: 'box' }), e('breathing', false, { pattern: 'calm' })];
    expect(bestExercise(list)).toMatchObject({ kind: 'breathing', pattern: 'box' });
    expect(bestExercise(list.slice(0, 2))).toMatchObject({ kind: 'grounding' });
  });
  it('ignores deleted entries', () => {
    expect(bestExercise([e('bodyScan', true, { deletedAt: 'x' }), e('bodyScan', true, { deletedAt: 'x' })])).toEqual(FALLBACK);
  });
});
