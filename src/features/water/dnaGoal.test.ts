import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { buildDemoProfile } from '../dna/demo.ts';
import type { DbMarker } from '../dna/view.ts';
import { dnaWaterGoal } from './dnaGoal.ts';
import { DEFAULT_GOAL_GLASSES } from './glasses.ts';

const profile = buildDemoProfile((markersJson as unknown as { markers: DbMarker[] }).markers); // SYNTHETIC

describe('DNA water goal', () => {
  it('no profile or no resolved waterMl target: null (the plain default applies)', () => {
    expect(dnaWaterGoal(null)).toBeNull();
    expect(dnaWaterGoal({ ...profile, targets: {} })).toBeNull();
  });
  it('resolves 2.0 L + the engine modifier, 80 % from drinks, in whole 250 ml glasses, with a trace for Why?', () => {
    const add = profile.targets['nutrition.targets.waterMl'].add;
    const g = dnaWaterGoal(profile)!;
    expect(g.adjust.amount).toBe(2000 + add);
    expect(g.glasses).toBe(Math.ceil(((2000 + add) * 0.8) / 250));
    expect(g.glasses).toBeGreaterThan(DEFAULT_GOAL_GLASSES);
    expect(g.adjust.traces.length).toBeGreaterThan(0);
  });
});
