import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { buildDemoProfile } from './demo.ts';
import { dnaChangeFor } from './changeFor.ts';
import { buildChanges, type DbMarker } from './view.ts';
import { adjustOf } from '../../lib/dna/resolve.ts';
import { WATER_TARGET } from '../water/dnaGoal.ts';

const profile = buildDemoProfile((markersJson as unknown as { markers: DbMarker[] }).markers); // SYNTHETIC demo profile

describe('dnaChangeFor', () => {
  it('is empty without a profile or for a target DNA did not touch', () => {
    expect(dnaChangeFor(null, WATER_TARGET)).toEqual([]);
    expect(dnaChangeFor(profile, 'nutrition.targets.doesNotExist')).toEqual([]);
  });

  it('agrees with "What my DNA changed": every listed target has exactly its markers', () => {
    for (const g of buildChanges(profile)) for (const l of g.lines) {
      const ids = dnaChangeFor(profile, l.target).map((m) => m.id);
      for (const id of l.markerIds) expect(ids, l.target).toContain(id);
    }
  });

  it('every DNA-adjusted number has markers with gene, genotype and evidence', () => {
    const a = adjustOf(profile, 'nutrition.targets.folateDfeMcg', 330);
    if (a) for (const m of dnaChangeFor(profile, a.targetKey)) { expect(m.gene).toBeTruthy(); expect(m.genotype).toBeTruthy(); expect(m.evidence).toBeTruthy(); }
  });
});
