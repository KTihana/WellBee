import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { buildDemoProfile } from './demo.ts';
import { overviewOf, sectionRowsWithoutOverview } from './overview.ts';
import { groupByTopic, topicOf } from './topics.ts';
import { buildView } from './view.ts';
import type { DbMarker } from './view.ts';

const DB = (markersJson as unknown as { markers: DbMarker[] }).markers;
const view = buildView(buildDemoProfile(DB), DB); // SYNTHETIC demo profile

describe('each topic once on the DNA Results tab', () => {
  const overview = overviewOf(view);
  it('the overview itself has no topic twice, and none in both Strengths and Sensitivities', () => {
    const all = [...overview.strengths, ...overview.sensitivities].map((g) => g.topic);
    expect(new Set(all).size).toBe(all.length);
    expect(overview.strengths.length).toBeGreaterThan(0);
  });
  it('the section lists leave out every topic the overview shows, and keep everything else', () => {
    const rest = sectionRowsWithoutOverview(view.bySection, overview, false);
    const seen = new Map<string, string>();
    for (const g of overview.strengths.concat(overview.sensitivities)) seen.set(g.topic, 'overview');
    for (const [section, rows] of rest) for (const grp of groupByTopic(rows)) {
      expect(seen.has(grp.topic), `${grp.topic} is in the overview and in ${section}`).toBe(false);
      seen.set(grp.topic, section);
    }
    // nothing else was lost: a topic that is in no overview group is still listed
    const before = new Set([...view.bySection.values()].flat().map(topicOf));
    for (const t of before) expect(seen.has(t) || overview.topics.has(t), t).toBe(true);
  });
  it('while searching or filtering nothing is removed (the overview is hidden then)', () => {
    expect(sectionRowsWithoutOverview(view.bySection, overview, true)).toBe(view.bySection);
  });
});
