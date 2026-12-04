import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { parseRawDna } from '../../lib/dna/formats.ts';
import { PackedGenotypes } from '../../lib/dna/packed.ts';
import { buildDnaProfile } from '../../lib/dna/profile.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import type { MarkerDb } from '../../lib/dna/types.ts';
import { buildStory } from './story.ts';
import { groupByTopic, topicOf } from './topics.ts';
import { buildView } from './view.ts';
import type { DbMarker } from './view.ts';

const DB = (markersJson as unknown as { markers: DbMarker[] }).markers;
function viewFor(copies: Record<string, 0 | 1 | 2>) {
  const rows = Object.entries(copies).map(([rsid, n], i) => {
    const m = DB.find((x) => x.rsid === rsid)!;
    const eff = m.effectAllele!; const oth = m.alleles!.find((a) => a !== eff)!;
    return { rsid, chr: '1', pos: i + 1, gt: n === 2 ? eff + eff : n === 1 ? [eff, oth].sort().join('') : oth + oth };
  });
  const profile = buildDnaProfile(PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed), { meta: { version: 't' }, markers: DB } as unknown as MarkerDb,
    { pregnancyMode: 'off', sex: 'female', now: '2026-11-11T00:00:00.000Z' });
  return buildView(profile, DB);
}

describe('one topic once', () => {
  it('six restless-legs markers become ONE group, strongest evidence speaks for it, all markers are kept for the details', () => {
    const v = viewFor({ rs2300478: 1, rs12469063: 1, rs2300482: 2, rs3923809: 2, rs9357271: 1, rs4626664: 1 });
    const g = groupByTopic(v.rows).filter((x) => x.topic === 'Restless legs');
    expect(g).toHaveLength(1);
    expect(g[0].rows.length).toBeGreaterThanOrEqual(3);
    expect(g[0].rep.evidence).toBe('strong');
  });
  it('no topic appears twice in any grouped list', () => {
    const v = viewFor({ rs2300478: 1, rs12469063: 0, rs2300482: 2, rs3923809: 1, rs174547: 2, rs174537: 1, rs1805008: 1, rs1805009: 0 });
    for (const rows of [v.rows, ...v.bySection.values()]) {
      const topics = groupByTopic(rows).map((g) => g.topic);
      expect(new Set(topics).size).toBe(topics.length);
    }
    expect(topicOf(v.rows[0])).toBeTruthy();
  });
  it('notable topics first, "nothing unusual" last; the order is stable', () => {
    const v = viewFor({ rs2300478: 0, rs1801133: 2, rs762551: 0, rs855791: 2 });
    const g = groupByTopic(v.rows);
    const flags = g.map((x) => x.notable);
    expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
    expect(groupByTopic([...v.rows].reverse()).map((x) => x.topic)).toEqual(g.map((x) => x.topic));
  });
});

describe('strengths', () => {
  it('typical-but-useful results become strengths (3 or more when the data supports it), each with a text in EN and HR', async () => {
    const v = viewFor({ rs762551: 0, rs2282679: 0, rs174547: 0, rs1801133: 0, rs855791: 0, rs10830963: 0, rs1805008: 0, rs1805009: 0, rs1805005: 0, rs4988235: 1 });
    const s = buildStory(v).strengths.map((i) => i.key);
    expect(s.length).toBeGreaterThanOrEqual(3);
    expect(s).toEqual(expect.arrayContaining(['caffeineFast', 'folateOk']));
    const en = (await import('./story.en.json')).default as Record<string, unknown>;
    const hr = (await import('./story.hr.json')).default as Record<string, unknown>;
    for (const k of s) { expect(en[k], k).toBeTruthy(); expect(hr[k], k).toBeTruthy(); }
  });
  it('a strength never appears next to its "be mindful" opposite', () => {
    const v = viewFor({ rs762551: 2, rs1801133: 2, rs855791: 2, rs2282679: 2 });
    const st = buildStory(v);
    const keys = new Set([...st.mindful, ...st.strengths].map((i) => i.key));
    expect(keys.has('caffeineSlow') && keys.has('caffeineFast')).toBe(false);
    expect(keys.has('mthfr') && keys.has('folateOk')).toBe(false);
    expect(keys.has('iron') && keys.has('ironOk')).toBe(false);
    expect(keys.has('vitD') && keys.has('vitDOk')).toBe(false);
  });
});
