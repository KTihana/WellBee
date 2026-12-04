import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { sectionOf, SECTION_ORDER, moduleOf } from './config.ts';
import { commonness, formatPct, genotypeFrequency } from './freq.ts';
import { humanize, markerText } from './text.ts';
import { buildDemoProfile, demoGenotypeRows } from './demo.ts';
import { parseRawDna } from '../../lib/dna/formats.ts';
import { PackedGenotypes } from '../../lib/dna/packed.ts';
import { buildDnaProfile } from '../../lib/dna/profile.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import type { MarkerDb } from '../../lib/dna/types.ts';
import { buildView, hiddenMarkerIds } from './view.ts';
import valuesEn from './values.en.json';
import valuesHr from './values.hr.json';
import type { DbMarker } from './view.ts';

const DB = (markersJson as unknown as { markers: DbMarker[] }).markers;

describe('Hardy-Weinberg genotype frequency', () => {
  it('computes q^2, 2pq, p^2 from the effect-allele frequency', () => {
    expect(genotypeFrequency(0.33, 0)).toBeCloseTo(0.4489, 4);
    expect(genotypeFrequency(0.33, 1)).toBeCloseTo(0.4422, 4);
    expect(genotypeFrequency(0.33, 2)).toBeCloseTo(0.1089, 4);
  });
  it('never invents a number for a missing or invalid frequency', () => {
    for (const p of [null, undefined, 0, 1, NaN, -0.2, 1.5]) expect(genotypeFrequency(p as number, 1)).toBeNull();
    expect(genotypeFrequency(0.3, undefined)).toBeNull();
    expect(genotypeFrequency(0.3, 3)).toBeNull();
    expect(commonness(null)).toBeNull();
    expect(commonness(0)).toBeNull();
  });
  it('formats percentages and 1-in-N', () => {
    expect(formatPct(0.04)).toBe('<0.1%');
    expect(formatPct(4.54)).toBe('4.5%');
    expect(formatPct(10.89)).toBe('11%');
    expect(commonness(0.1089)?.oneIn).toBe(9);
  });
});

describe('config + text', () => {
  it('maps every category/tier of the bundled DB to a known section', () => {
    for (const m of DB) expect(SECTION_ORDER).toContain(sectionOf(m.category, m.tier));
  });
  it('maps targets to modules', () => {
    expect(moduleOf('nutrition.targets.fiberG')).toBe('nutrition');
    expect(moduleOf('diet.avoid')).toBe('foods');
    expect(moduleOf('labs.watch')).toBe('labs');
  });
  it('markerText falls back to English, except long sentences in Croatian', () => {
    expect(markerText({ interpretation: 'en text' }, 'interpretation', 'en')).toBe('en text');
    expect(markerText({ interpretation: 'en text' }, 'interpretation', 'hr')).toBeUndefined();
    expect(markerText({ variant: 'C677T' }, 'variant', 'hr')).toBe('C677T');
    expect(markerText({ interpretation: 'en', i18n: { hr: { interpretation: 'hr' } } }, 'interpretation', 'hr')).toBe('hr');
    expect(markerText(undefined, 'caveat', 'hr')).toBeUndefined();
    expect(humanize('cyp2c19_rapid_ppi')).toBe('CYP2C19 rapid PPI');
  });
});

const profileFor = (map: Record<string, string>) => {
  const rows = Object.entries(map).map(([rsid, gt], i) => ({ rsid, chr: '1', pos: i + 1, gt }));
  return buildDnaProfile(PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed), { meta: { version: 't' }, markers: DB } as unknown as MarkerDb,
    { pregnancyMode: 'off', sex: 'female', now: '2026-11-08T00:00:00.000Z' });
};

describe('view model on a synthetic profile', () => {
  const profile = buildDemoProfile(DB);
  const view = buildView(profile, DB);
  it('has rows only for callable markers and lists left-out tests in notTested only', () => {
    expect(view.rows.length).toBeGreaterThan(100);
    expect(view.rows.every((r) => r.genotype)).toBe(true);
    expect(view.notTested.map((n) => n.id)).toEqual(expect.arrayContaining(['apoe', 'hfe_c282y', 'f5_leiden']));
    expect(view.rows.find((r) => r.id === 'rs429358')).toBeUndefined();
  });
  it('never shows composites that are not callable or their components as standalone results', () => {
    const hidden = hiddenMarkerIds(DB);
    for (const r of view.rows) expect(hidden.has(r.id), r.id).toBe(false);
    for (const g of view.changes) for (const l of g.lines) for (const id of l.markerIds) expect(hidden.has(id), `${l.key} <- ${id}`).toBe(false);
    for (const c of profile.contributions) if (hidden.has(c.markerId)) expect(typeof c.value, `${c.markerId} ${c.target}`).toBe('string');
    expect(view.notTested.map((n) => n.id)).toEqual(expect.arrayContaining(['apoe']));
  });
  it('overview classification follows the rules her genotype triggers', () => {
    expect(view.sensitivities.length).toBeLessThanOrEqual(5);
    expect(view.sensitivities.every((r) => r.kind === 'sensitivity' && r.evidence !== 'preliminary')).toBe(true);
    expect(view.strengths.every((r) => r.kind === 'strength')).toBe(true);
    const ids = new Set(view.sensitivities.map((r) => r.id));
    for (const s of view.strengths) expect(ids.has(s.id)).toBe(false);
  });
  it('every change line belongs to a module and links to markers present in the view', () => {
    expect(view.changeCount).toBeGreaterThan(20);
    for (const g of view.changes) for (const l of g.lines) {
      expect(moduleOf(l.target)).toBe(g.module);
      expect(l.markerIds.length).toBeGreaterThan(0);
      for (const id of l.markerIds) expect(view.byId.has(id), id).toBe(true);
    }
  });
  it('the demo genotype is consistent within a gene / LD group', () => {
    const byKey = new Map<string, Set<number>>();
    for (const r of view.rows) {
      if (r.composite || r.copies === undefined || !r.db) continue;
      const key = `${r.db.ldGroup || r.gene}|${['clinical', 'carrier'].includes(r.tier)}`;
      byKey.set(key, (byKey.get(key) ?? new Set()).add(r.copies));
    }
    for (const [k, v] of byKey) expect(v.size, k).toBe(1);
    expect(demoGenotypeRows(DB).length).toBeGreaterThan(300);
  });
});

describe('strengths vs sensitivities', () => {
  const rowOf = (map: Record<string, string>, id: string) => buildView(profileFor(map), DB).rows.find((r) => r.id === id);
  it('LCT GG (non-persistence) is a sensitivity, never a strength', () => {
    const v = buildView(profileFor({ rs4988235: 'GG' }), DB);
    expect(v.rows.find((r) => r.id === 'rs4988235')?.kind).toBe('sensitivity');
    expect(v.strengths.map((r) => r.id)).not.toContain('rs4988235');
    expect(v.sensitivities.map((r) => r.id)).toContain('rs4988235');
  });
  it('LCT AA (persistence) is not a sensitivity', () => {
    expect(rowOf({ rs4988235: 'AA' }, 'rs4988235')?.kind).not.toBe('sensitivity');
  });
});

describe('rule-value texts', () => {
  const slugs = new Set<string>();
  for (const m of DB) for (const r of m.affects) for (const e of r.effects) if (typeof e.value === 'string' && /^[A-Za-z0-9_]+$/.test(e.value)) slugs.add(e.value);
  it('every slug used by the marker DB has an English and a Croatian sentence', () => {
    const en = valuesEn as Record<string, string>;
    const hr = valuesHr as Record<string, string>;
    expect(slugs.size).toBeGreaterThan(300);
    const missing = [...slugs].filter((s) => !en[s]?.trim() || !hr[s]?.trim());
    expect(missing).toEqual([]);
  });
});
