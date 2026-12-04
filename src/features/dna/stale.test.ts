import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { buildDemoProfile } from './demo.ts';
import { sectionOf } from './config.ts';
import { buildView } from './view.ts';
import type { DbMarker } from './view.ts';

const DB = (markersJson as unknown as { meta: { version: string }; markers: DbMarker[] });

/** a marker list as an OLDER app version had it: the current list plus two medicine markers that have since been removed */
function oldMarkers(): DbMarker[] {
  const old = JSON.parse(JSON.stringify(DB.markers)) as DbMarker[];
  const base = { rsid: '', chr: '1', alleles: ['A', 'G'], effectAllele: 'G', otherAllele: 'A', effectKind: 'risk', category: 'pgx.cyp2c19', tier: 'pharmaco', evidence: 'strong', magnitude: 2, hidden: false, directionVerified: true,
    genotypes: { AA: { copies: 0, label: 'AA' }, AG: { copies: 1, label: 'AG', interpretation: 'Medicine response differs.' }, GG: { copies: 2, label: 'GG', interpretation: 'Medicine response differs a lot.' } },
    affects: [{ when: 'copies>=1', effects: [{ op: 'flag', target: 'meds.flag', value: 'cyp2c19_poor_metabolizer_review_medicines' }] }], sources: [], popFreq: { eur: 0.2, global: 0.2 } };
  old.push({ ...base, id: 'rs4244285', rsid: 'rs4244285', gene: 'CYP2C19' } as unknown as DbMarker, { ...base, id: 'rs3892097', rsid: 'rs3892097', gene: 'CYP2D6', category: 'pgx.cyp2d6' } as unknown as DbMarker);
  return old;
}

describe('a cached DNA profile from an older marker list', () => {
  it('shows no removed markers, no medicine change lines and no stale not-tested entries through the current view', () => {
    const stale = buildDemoProfile(oldMarkers());
    expect(stale.markers.some((m) => m.id === 'rs4244285'), 'fixture really contains the removed marker').toBe(true);
    expect(stale.contributions.some((c) => c.target === 'meds.flag'), 'fixture really has medicine contributions').toBe(true);
    const v = buildView(stale, DB.markers);
    expect(v.rows.filter((r) => r.tier === 'pharmaco' || r.category.startsWith('pgx'))).toEqual([]);
    expect(v.rows.some((r) => ['rs4244285', 'rs3892097'].includes(r.id))).toBe(false);
    expect(v.changes.flatMap((g) => g.lines).filter((l) => /meds|pgx/.test(l.target) || l.markerIds.some((i) => ['rs4244285', 'rs3892097'].includes(i)))).toEqual([]);
    expect(v.notTested.filter((n) => /cyp|drug|medic|warfarin|statin|dpyd|tpmt/i.test(`${n.id} ${n.name}`))).toEqual([]);
  });
  it('rows are only for markers the current list has, and every one of them has a section', () => {
    const v = buildView(buildDemoProfile(oldMarkers()), DB.markers);
    const ids = new Set(DB.markers.map((m) => m.id));
    for (const r of v.rows) { expect(ids.has(r.id), r.id).toBe(true); expect(r.section, r.id).toBeTruthy(); }
  });
});

describe('sections', () => {
  it('unknown or removed categories have no section (they are dropped, never filed under Health)', () => {
    expect(sectionOf('pgx.cyp2c19', 'pharmaco')).toBeNull();
    expect(sectionOf('pgx.cyp2c19', 'trait')).toBeNull();
    expect(sectionOf('made.up', 'trait')).toBeNull();
  });
  it('every marker in the current list maps to a section', () => {
    for (const m of DB.markers) expect(sectionOf(m.category, m.tier), `${m.id} ${m.category}`).not.toBeNull();
  });
});

describe('marker list version', () => {
  it('is a content hash of the markers, so any change to the list changes it (cached profiles are rebuilt)', () => {
    const hash = createHash('sha256').update(JSON.stringify(DB.markers)).digest('hex').slice(0, 10);
    expect(DB.meta.version).toBe(`1.1.${hash}`);
  });
});
