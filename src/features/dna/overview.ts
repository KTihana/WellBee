/**
 * The DNA page "Results" tab shows each topic ONCE: the overview (Strengths / Sensitivities) comes first, and the section lists below
 * leave out every topic the overview already shows. While searching or filtering the overview is hidden and the sections show everything.
 */
import { buildStory } from './story.ts';
import { isTypical } from './plain.ts';
import { groupByTopic, topicOf, type TopicGroup } from './topics.ts';
import type { DnaView, Row } from './view.ts';
import type { SectionId } from './config.ts';

export interface Overview { strengths: TopicGroup[]; sensitivities: TopicGroup[]; topics: Set<string> }

/** one representative row per topic, strengths (up to 6, "In short" strengths included) and sensitivities (non-typical), no topic in both */
export function overviewOf(view: DnaView): Overview {
  const storyStrengths = buildStory(view).strengths.map((i) => i.best);
  const sensitivities = groupByTopic(view.sensitivities.filter((r) => !isTypical(r)));
  const sens = new Set(sensitivities.map((g) => g.topic));
  const strengths = groupByTopic([...storyStrengths, ...view.strengths.filter((r) => !isTypical(r))]).filter((g) => !sens.has(g.topic)).slice(0, 6);
  return { strengths, sensitivities, topics: new Set([...strengths, ...sensitivities].map((g) => g.topic)) };
}

/**
 * The rows each section list shows. Each topic appears once on the whole tab: topics the overview shows are left out, and a topic whose markers
 * sit in several sections is listed once, in the section of its strongest marker (all its markers behind that one entry).
 * Pass `filtered` = searching: nothing is removed or moved.
 */
export function sectionRowsWithoutOverview(bySection: Map<SectionId, Row[]>, overview: Overview, filtered: boolean): Map<SectionId, Row[]> {
  if (filtered) return bySection;
  const out = new Map<SectionId, Row[]>();
  for (const g of groupByTopic([...bySection.values()].flat())) {
    if (overview.topics.has(g.topic)) continue;
    out.set(g.rep.section, [...(out.get(g.rep.section) ?? []), ...g.rows]);
  }
  // keep each section's own order (strongest first)
  for (const [s, rows] of bySection) if (out.has(s)) { const order = new Map(rows.map((r, i) => [r.id, i])); out.set(s, out.get(s)!.sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9))); }
  for (const [s, rows] of out) if (!bySection.has(s)) out.set(s, rows);
  return out;
}
