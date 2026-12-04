import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { buildDemoProfile } from '../dna/demo.ts';
import type { DbMarker } from '../dna/view.ts';
import { adjustOf, resolveOn } from '../../lib/dna/resolve.ts';
import { applyDnaTargets, DNA_NUTRIENT_TARGETS } from './dnaTargets.ts';
import { dailyTargets } from './targets.ts';

const MARKERS = (markersJson as unknown as { markers: DbMarker[] }).markers;
const profile = buildDemoProfile(MARKERS); // SYNTHETIC demo profile
const base = dailyTargets({ weightKg: 60 });

describe('resolveOn', () => {
  const nt = (o: object) => ({ add: 0, contributions: [], ...o });
  it('adds, floors, caps and sets; null when nothing changes or the sets conflict', () => {
    expect(resolveOn(400, nt({ add: 75 }))).toBe(475);
    expect(resolveOn(25, nt({ add: 3, min: 28 }))).toBe(28);
    expect(resolveOn(25, nt({ add: 0, min: 20 }))).toBeNull();
    expect(resolveOn(400, nt({ max: 300 }))).toBe(300);
    expect(resolveOn(400, nt({ set: 500 }))).toBe(500);
    expect(resolveOn(15, nt({ add: 200 }), 1 / 40)).toBe(20);
    expect(resolveOn(400, nt({ add: 0 }))).toBeNull();
    expect(resolveOn(400, nt({ set: 500, setConflict: true }))).toBeNull();
    expect(resolveOn(400, undefined)).toBeNull();
  });
});

describe('DNA-driven nutrition targets (synthetic demo profile)', () => {
  it('without a profile nothing changes', () => {
    expect(applyDnaTargets(base, null)).toEqual({ targets: base, dna: {} });
  });

  it('every changed target comes from a resolved engine target and carries a trace; unchanged ones stay at the default', () => {
    const { targets, dna } = applyDnaTargets(base, profile);
    expect(Object.keys(dna).length).toBeGreaterThan(0);
    for (const [k, a] of Object.entries(dna)) {
      expect(a!.traces.length, k).toBeGreaterThan(0);
      expect(a!.amount).not.toBe(a!.baseline);
      expect(profile.targets[a!.targetKey], k).toBeDefined();
    }
    for (const k of Object.keys(base) as (keyof typeof base)[]) if (!dna[k]) expect(targets[k]).toEqual(base[k]);
  });

  it('matches the engine numbers: vitamin A +100 RAE, vitamin D +200 IU (= 5 ug), fibre +3 with a 28 g floor, calcium +300', () => {
    const { targets } = applyDnaTargets(base, profile);
    expect(targets.vitA!.amount).toBe(base.vitA!.amount + (profile.targets['nutrition.targets.vitAMcgRae']?.add ?? 0));
    expect(targets.vitD!.amount).toBe(base.vitD!.amount + profile.targets['nutrition.targets.vitDIu'].add / 40);
    const fibre = profile.targets['nutrition.targets.fiberG'];
    expect(targets.fibre!.amount).toBe(Math.max(base.fibre!.amount + fibre.add, fibre.min ?? 0));
    expect(targets.ca!.amount).toBe(base.ca!.amount + profile.targets['nutrition.targets.calciumMg'].add);
    expect(targets.fibre!.kind).toBe('min');
  });

  it('only maps targets the engine knows', () => {
    for (const m of Object.values(DNA_NUTRIENT_TARGETS)) expect(m!.key).toMatch(/^nutrition\.targets\./);
  });

  it('water goal helper: waterMl add resolves on the 2.0 L reference', () => {
    const a = adjustOf(profile, 'nutrition.targets.waterMl', 2000);
    expect(a?.amount).toBe(2000 + profile.targets['nutrition.targets.waterMl'].add);
    expect(a?.traces.length).toBeGreaterThan(0);
  });

  it('a profile without the target leaves the number alone', () => {
    const empty = { ...profile, targets: {} };
    expect(applyDnaTargets(base, empty).dna).toEqual({});
  });
});
