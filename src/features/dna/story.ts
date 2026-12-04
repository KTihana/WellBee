/**
 * "In short": plain-language story built from the callable results in a DnaView. Pure (no React, no i18n): it picks WHICH curated
 * entries apply (by marker id and effect-allele copies); the sentences live in story.en.json / story.hr.json under the entry key.
 * Only markers present in the view are ever used (hidden / untested / not callable markers are not rows, so they can never appear).
 */
import { EVIDENCE_RANK } from './config.ts';
import { genotypeFrequency } from './freq.ts';
import type { DnaView, Row } from './view.ts';

export type StoryBucket = 'mindful' | 'strength' | 'fun';
/** effect-allele copies: c0 = none, c1 = exactly one, c1+ = one or two, c2 = two */
export type StoryWhen = 'c0' | 'c1' | 'c1+' | 'c2';

export interface StoryDef { key: string; ids: string[]; bucket: StoryBucket; when: StoryWhen; /** always add "talk to your doctor" */ health?: boolean }

const D = (key: string, bucket: StoryBucket, when: StoryWhen, ids: string[], health = false): StoryDef => ({ key, ids, bucket, when, health });

export const STORY_DEFS: readonly StoryDef[] = [
  // be mindful of
  D('mthfr', 'mindful', 'c2', ['rs1801133']),
  D('lactose', 'mindful', 'c0', ['rs4988235']),
  D('caffeineSlow', 'mindful', 'c2', ['rs762551']),
  D('vitD', 'mindful', 'c2', ['rs2282679']),
  D('iron', 'mindful', 'c2', ['rs855791']),
  D('omega3', 'mindful', 'c2', ['rs174547', 'rs174537']),
  D('choline', 'mindful', 'c2', ['rs12325817']),
  D('vitA', 'mindful', 'c2', ['rs7501331']),
  D('lateMeals', 'mindful', 'c2', ['rs10830963']),
  D('triglycerides', 'mindful', 'c2', ['rs662799']),
  D('appetite', 'mindful', 'c2', ['rs9939609', 'rs1558902', 'rs17782313']),
  D('bloodSugar', 'mindful', 'c2', ['rs7903146'], true),
  D('uricAcid', 'mindful', 'c2', ['rs2231142'], true),
  D('alcohol', 'mindful', 'c1', ['rs671']),
  D('alcoholTwo', 'mindful', 'c2', ['rs671']),
  D('salt', 'mindful', 'c2', ['rs699']),
  D('celiac', 'mindful', 'c1+', ['rs2187668'], true),
  D('restlessLegs', 'mindful', 'c2', ['rs2300478', 'rs3923809'], true),
  D('sun', 'mindful', 'c1+', ['rs1805007', 'rs1805008', 'rs1805009'], true),
  D('skinBarrier', 'mindful', 'c1+', ['rs61816761'], true),
  D('liver', 'mindful', 'c2', ['rs738409'], true),
  D('lipoproteinA', 'mindful', 'c1+', ['rs3798220'], true),
  D('eyes', 'mindful', 'c2', ['rs1061170', 'rs10490924'], true),
  D('nightOwl', 'mindful', 'c1+', ['rs184039278']),
  D('bones', 'mindful', 'c1+', ['rs3736228'], true),
  D('muscleRecovery', 'mindful', 'c2', ['rs17602729'], true),
  D('joints', 'mindful', 'c2', ['rs143383']),
  D('endometriosis', 'mindful', 'c2', ['rs7521902', 'rs10859871', 'rs1537377'], true),
  // clinical-tier results: only when the chip shows a non-typical copy; always with the "confirm with a clinical test" caveat
  D('g6pd', 'mindful', 'c1+', ['rs1050828', 'rs5030868'], true),
  D('alpha1', 'mindful', 'c1+', ['rs28929474'], true),
  D('glaucomaGene', 'mindful', 'c1+', ['rs74315329'], true),
  D('trem2', 'mindful', 'c1+', ['rs75932628'], true),
  D('apob', 'mindful', 'c1+', ['rs5742904'], true),
  // strengths
  D('lactaseOk', 'strength', 'c1+', ['rs4988235']),
  D('hdl', 'strength', 'c1+', ['rs3764261', 'rs708272']),
  D('lpl', 'strength', 'c1+', ['rs328']),
  D('pparg', 'strength', 'c1+', ['rs1801282']),
  D('ldlLow', 'strength', 'c1+', ['rs12740374', 'rs6511720']),
  D('eyesOk', 'strength', 'c1+', ['rs800292']),
  D('gutOk', 'strength', 'c1+', ['rs11209026']),
  D('uricLow', 'strength', 'c1+', ['rs16890979']),
  D('kidneyOk', 'strength', 'c1+', ['rs12917707']),
  D('adiponectin', 'strength', 'c1+', ['rs17300539']),
  D('memory', 'strength', 'c2', ['rs17070145']),
  D('migraineLow', 'strength', 'c0', ['rs10166942']),
  // "typical" results that are genuinely useful to know, told positively (each is the opposite of a "be mindful" entry above)
  D('caffeineFast', 'strength', 'c0', ['rs762551']),
  D('vitDOk', 'strength', 'c0', ['rs2282679']),
  D('omega3Ok', 'strength', 'c0', ['rs174547', 'rs174537']),
  D('folateOk', 'strength', 'c0', ['rs1801133']),
  D('ironOk', 'strength', 'c0', ['rs855791']),
  D('lateMealsOk', 'strength', 'c0', ['rs10830963']),
  D('sunOk', 'strength', 'c0', ['rs1805005', 'rs1805008', 'rs1805009']),
  D('actn3Power', 'strength', 'c0', ['rs1815739']),
  D('actn3Endurance', 'strength', 'c2', ['rs1815739']),
  // fun facts
  D('bitterHigh', 'fun', 'c2', ['rs713598']),
  D('bitterLow', 'fun', 'c0', ['rs713598']),
  D('coffeeMore', 'fun', 'c2', ['rs4410790']),
  D('eyesBrown', 'fun', 'c0', ['rs12913832']),
  D('eyesLight', 'fun', 'c2', ['rs12913832']),
  D('eyesMixed', 'fun', 'c1', ['rs12913832']),
  D('shortSleep', 'fun', 'c1+', ['rs121912617']),
  D('adh1b', 'fun', 'c1+', ['rs1229984']),
  D('deepSleep', 'fun', 'c1+', ['rs73598374']),
];

/** carrier results that are low-penetrance variants: never summarised as "carrier of a condition" */
const CARRIER_SKIP = new Set(['rs17580', 'rs3743930']);

export interface StoryItem {
  /** text key under dna.story.items.<key> (carrier groups use `carrier` / `carrierTwo`, with {genes}) */
  key: string;
  bucket: StoryBucket;
  /** every row behind the entry (marker details link to these) */
  rows: Row[];
  best: Row;
  evidence: Row['evidence'];
  health: boolean;
  genes: string[];
  rank: number;
}
export interface Story { mindful: StoryItem[]; strengths: StoryItem[]; fun: StoryItem[]; empty: boolean }

/** a strength is hidden when its opposite "be mindful" entry fires (never tell both sides of the same trait) */
const OPPOSITE: Record<string, string> = { uricLow: 'uricAcid', lpl: 'triglycerides', eyesOk: 'eyes', caffeineFast: 'caffeineSlow', vitDOk: 'vitD', omega3Ok: 'omega3', folateOk: 'mthfr', ironOk: 'iron', lateMealsOk: 'lateMeals', sunOk: 'sun' };
/** genotypes more common than this in Europeans are "average", not a finding (skipped for mindful and strengths) */
const COMMON_MAX = 0.3;
const tooCommon = (r: Row) => { const f = genotypeFrequency(r.db?.popFreq?.eur, r.copies); return f !== null && f > COMMON_MAX; };

/** fun facts, lactase persistence and the "typical but useful" strengths are told even when common */
const TOLD_WHEN_COMMON = new Set(['lactaseOk', 'caffeineFast', 'vitDOk', 'omega3Ok', 'folateOk', 'ironOk', 'lateMealsOk', 'sunOk', 'actn3Power', 'actn3Endurance']);
const skipCommon = (d: StoryDef, r: Row) => d.bucket !== 'fun' && !TOLD_WHEN_COMMON.has(d.key) && tooCommon(r);

/** story entry (key) that explains this marker row, for a headline in the results lists; carriers have none */
export function storyKeyFor(row: Row): string | undefined {
  const d = STORY_DEFS.find((x) => x.ids.includes(row.id) && row.copies !== undefined && match(x.when, row.copies) && !skipCommon(x, row));
  return d?.key;
}

const match = (when: StoryWhen, copies: number) => (when === 'c0' ? copies === 0 : when === 'c1' ? copies === 1 : when === 'c1+' ? copies >= 1 : copies >= 2);
const score = (r: Row) => (EVIDENCE_RANK[r.evidence] ?? 1) * 10 + r.magnitude;

function make(key: string, bucket: StoryBucket, rows: Row[], health: boolean): StoryItem {
  const sorted = [...rows].sort((a, b) => score(b) - score(a) || a.gene.localeCompare(b.gene));
  const best = sorted[0];
  const strongest = rows.some((r) => r.evidence === 'strong') ? 'strong' : rows.some((r) => r.evidence === 'moderate') ? 'moderate' : 'preliminary';
  return { key, bucket, rows: sorted, best, evidence: strongest, health: health || rows.some((r) => r.tier === 'health' || r.tier === 'carrier'),
    genes: [...new Set(sorted.map((r) => r.gene))], rank: score(best) };
}
const byRank = (a: StoryItem, b: StoryItem) => b.rank - a.rank || a.key.localeCompare(b.key);

export function buildStory(view: DnaView): Story {
  const out: Story = { mindful: [], strengths: [], fun: [], empty: false };
  for (const d of STORY_DEFS) {
    // a row exists only for a callable result on her chip; hidden markers, composites and untested ones are not rows
    const rows = d.ids.map((id) => view.byId.get(id)).filter((r): r is Row => !!r && !r.composite && r.copies !== undefined && match(d.when, r.copies)
      && !skipCommon(d, r));
    if (!rows.length) continue;
    const item = make(d.key, d.bucket, rows, !!d.health);
    (d.bucket === 'mindful' ? out.mindful : d.bucket === 'strength' ? out.strengths : out.fun).push(item);
  }
  const carriers = view.rows.filter((r) => r.tier === 'carrier' && !r.composite && r.copies !== undefined && r.copies >= 1 && !CARRIER_SKIP.has(r.id) && r.evidence !== 'preliminary');
  // two or more different carrier variants in one gene count as "needs a proper check", like two copies
  const perGene = new Map<string, number>();
  for (const r of carriers) perGene.set(r.gene, (perGene.get(r.gene) ?? 0) + 1);
  const isTwo = (r: Row) => (r.copies ?? 0) >= 2 || (perGene.get(r.gene) ?? 0) >= 2;
  const one = carriers.filter((r) => !isTwo(r));
  const two = carriers.filter(isTwo);
  if (one.length) out.mindful.push({ ...make('carrier', 'mindful', one, true), health: true });
  if (two.length) out.mindful.push({ ...make('carrierTwo', 'mindful', two, true), health: true });
  const mindfulKeys = new Set(out.mindful.map((i) => i.key));
  out.strengths = out.strengths.filter((i) => !(OPPOSITE[i.key] && mindfulKeys.has(OPPOSITE[i.key])));
  out.mindful.sort(byRank); out.strengths.sort(byRank); out.fun.sort(byRank);
  out.empty = !out.mindful.length && !out.strengths.length && !out.fun.length;
  return out;
}
