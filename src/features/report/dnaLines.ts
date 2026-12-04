import type { DnaLine } from '../../lib/doctorReport.ts';
import { isTypical, plainFor } from '../dna/plain.ts';
import { groupByTopic } from '../dna/topics.ts';
import type { Row } from '../dna/view.ts';

export const MAX_DNA_LINES = 12;

/**
 * DNA results for the doctor report: one plain-words line per topic, strong and moderate evidence only, nothing "typical".
 * Only the plain headline and sentence are used; the genotype, rsID and gene letters are never read.
 */
export function dnaLines(rows: Row[], lang: string): DnaLine[] {
  const solid = rows.filter((r) => (r.evidence === 'strong' || r.evidence === 'moderate') && !isTypical(r));
  const out: DnaLine[] = [];
  for (const g of groupByTopic(solid)) {
    const p = plainFor(g.rep, lang);
    if (p) out.push({ topic: g.topic, headline: p.h, text: p.w });
    if (out.length >= MAX_DNA_LINES) break;
  }
  return out;
}
