/**
 * One topic once: markers that explain the same thing (e.g. six "Restless legs" SNPs) are merged into ONE entry in every DNA list.
 * The topic is the plain-copy topic of the marker (plain.en.json); a marker without one is its own topic.
 * Order inside a list: notable results first (evidence strength, then effect size), "nothing unusual" last. Stable (ties by topic name).
 * Pure: no React.
 */
import { EVIDENCE_RANK } from './config.ts';
import { isTypical, plainEntry } from './plain.ts';
import type { Row } from './view.ts';

export interface TopicGroup {
  topic: string;
  /** the row that speaks for the topic: the most notable, then the strongest evidence, then the biggest effect */
  rep: Row;
  /** every row behind the topic (rep first) */
  rows: Row[];
  /** at least one marker of the topic shows something other than "nothing unusual" */
  notable: boolean;
}

export const topicOf = (row: Pick<Row, 'id' | 'composite'>): string => plainEntry(row.id, 'en')?.topic ?? row.id;

const score = (r: Row) => (EVIDENCE_RANK[r.evidence] ?? 1) * 10 + r.magnitude;
const typical = (r: Row) => isTypical(r);

/** Merge rows by topic and order the groups: notable first, then "nothing unusual". */
export function groupByTopic(rows: Row[]): TopicGroup[] {
  const map = new Map<string, Row[]>();
  for (const r of rows) map.set(topicOf(r), [...(map.get(topicOf(r)) ?? []), r]);
  const groups: TopicGroup[] = [];
  for (const [topic, list] of map) {
    const sorted = [...list].sort((a, b) => Number(typical(a)) - Number(typical(b)) || score(b) - score(a) || a.gene.localeCompare(b.gene) || a.id.localeCompare(b.id));
    groups.push({ topic, rep: sorted[0], rows: sorted, notable: !typical(sorted[0]) });
  }
  return groups.sort((a, b) => Number(b.notable) - Number(a.notable) || score(b.rep) - score(a.rep) || a.topic.localeCompare(b.topic));
}

/** the first row of each topic only, same order (for lists that show a single row per topic) */
export const onePerTopic = (rows: Row[]): Row[] => groupByTopic(rows).map((g) => g.rep);
