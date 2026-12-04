/**
 * ONE shared recommendation API over the DNA profile (docs/dna-integration.md).
 * Sections ask `recommend(profile, section)`; no profile -> empty result, so sections fall back to their defaults silently.
 *
 * Evidence rule: only contributions with strong or moderate evidence change defaults (`defaults`). Preliminary ones are returned
 * separately (`early`) and may only appear inside a "Why?" as "early evidence". DNA is never a diagnosis; labs override DNA.
 * Several markers that say the same thing (same target + value) are merged into ONE recommendation with all markers as `why` lines.
 * Pure: no DOM, no storage, no network. Marker sources come from the optional marker DB passed in.
 */
import type { Contribution, DnaProfile, MarkerEffect } from './types.ts';

export type DnaSection = 'nutrition' | 'supplements' | 'sleep' | 'fitness' | 'skincare' | 'haircare' | 'cycle' | 'labs';
export type Evidence = 'strong' | 'moderate' | 'preliminary';

export interface DnaSource { label: string; url?: string }
export interface DnaWhyLine { markerId: string; gene: string; rsids: string[]; genotype: string; evidence: Evidence; summary: string; sources: DnaSource[] }

/** One recommendation: a list item (`prefer`/`avoid`/`flag`/`suggest`) or a numeric modifier (`add`/`min`/`max`/`set`). */
export interface NumericMod { add: number; min?: number; max?: number; set?: number }

export interface DnaRec {
  /** stable id: `<target>|<value>` for lists, `<target>` for numbers */
  id: string;
  target: string;
  op: MarkerEffect['op'];
  /** list item id (snake_case, text lives with the consumer) or the combined number / string for a numeric target */
  value: number | string;
  /** numeric targets only: the combined modifier (resolve it on your baseline with `numberFor`) */
  num?: NumericMod;
  /** strongest evidence among the markers behind it */
  evidence: Evidence;
  why: DnaWhyLine[];
}

export interface SectionRecs {
  section: DnaSection;
  /** strong or moderate evidence: may change defaults */
  defaults: DnaRec[];
  /** preliminary only: show inside "Why?" as "early evidence", never change a default */
  early: DnaRec[];
}

export const EMPTY: Omit<SectionRecs, 'section'> = { defaults: [], early: [] };

/** engine target -> section (first match wins; prefixes end with '.') */
const SECTION_OF: [string, DnaSection][] = [
  ['nutrition.', 'nutrition'], ['diet.', 'nutrition'], ['supplements.', 'supplements'], ['sleep.', 'sleep'],
  ['fitness.', 'fitness'], ['training.', 'fitness'], ['skin.', 'skincare'], ['hair.', 'haircare'], ['cycle.', 'cycle'], ['labs.', 'labs'],
];
export const sectionOf = (target: string): DnaSection | undefined => SECTION_OF.find(([p]) => target.startsWith(p))?.[1];

/**
 * Contributions kept out of a section on purpose (marker id + target) although the marker DB lists them:
 * - COL1A1 Sp1 (rs1800012): the evidence is for bone density, a skin-collagen link is not established.
 * - HERC2 (rs12913832): an EYE-colour marker, not a skin or hair finding; it stays in the DNA page Traits.
 * - HLA-C psoriasis locus (rs10484554): a disease-risk finding, kept on the DNA page, not turned into a routine tip.
 */
const EXCLUDE: ReadonlySet<string> = new Set(['rs1800012|skin.routine', 'rs10484554|skin.note',
  'rs12913832|skin.note']);

const RANK: Record<Evidence, number> = { preliminary: 0, moderate: 1, strong: 2 };
const best = (a: Evidence, b: Evidence): Evidence => (RANK[a] >= RANK[b] ? a : b);

export interface MarkerSourceDb { markers: { id: string; sources?: { type?: string; label: string; url?: string | null }[] }[] }

function sourcesFor(db: MarkerSourceDb | undefined, id: string): DnaSource[] {
  const m = db?.markers.find((x) => x.id === id);
  return (m?.sources ?? []).filter((s) => !!s.url).slice(0, 2).map((s) => ({ label: s.label, url: s.url ?? undefined }));
}

const why = (c: Contribution, db?: MarkerSourceDb): DnaWhyLine => ({
  markerId: c.markerId, gene: c.trace.gene, rsids: c.trace.rsids, genotype: c.trace.genotype, evidence: c.trace.evidence,
  summary: c.trace.summary, sources: sourcesFor(db, c.markerId),
});

/** the applied contributions of a section, minus the deliberate exclusions */
function contributionsOf(profile: DnaProfile, section: DnaSection): Contribution[] {
  return profile.contributions.filter((c) => c.layer === 'dna' && sectionOf(c.target) === section && !EXCLUDE.has(`${c.markerId}|${c.target}`));
}

const NUMERIC_OPS = new Set<MarkerEffect['op']>(['add', 'min', 'max', 'set']);

/** combine numeric contributions the way the engine does (add sums, min raises, max caps, equal sets collapse); null on a set conflict */
function combine(cs: Contribution[]): NumericMod | null {
  const out: NumericMod = { add: 0 };
  const sets = new Set<number>();
  for (const c of cs) {
    const v = typeof c.value === 'number' ? c.value : Number(c.value);
    if (!Number.isFinite(v)) continue;
    if (c.op === 'add') out.add += c.appliedValue ?? v;
    else if (c.op === 'min') out.min = Math.max(out.min ?? -Infinity, v);
    else if (c.op === 'max') out.max = Math.min(out.max ?? Infinity, v);
    else if (c.op === 'set') sets.add(v);
  }
  if (sets.size > 1) return null;
  if (sets.size === 1) out.set = [...sets][0];
  return out;
}

/** Recommendations of one section. No profile -> nothing. */
export function recommend(profile: DnaProfile | null | undefined, section: DnaSection, db?: MarkerSourceDb): SectionRecs {
  if (!profile) return { section, ...EMPTY };
  const groups = new Map<string, Contribution[]>();
  for (const c of contributionsOf(profile, section)) {
    if (!c.applied && c.evidence !== 'preliminary') continue; // held for another reason (LD, pregnancy ...): not a recommendation
    const k = NUMERIC_OPS.has(c.op) ? c.target : `${c.target}|${c.op}|${c.value}`;
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const defaults: DnaRec[] = [];
  const early: DnaRec[] = [];
  const numericDone = new Set<string>();
  for (const cs of groups.values()) {
    const first = cs[0];
    const solid = cs.filter((c) => c.evidence !== 'preliminary');
    const prelim = cs.filter((c) => c.evidence === 'preliminary');
    if (NUMERIC_OPS.has(first.op)) {
      if (numericDone.has(first.target)) continue;
      numericDone.add(first.target);
      const all = contributionsOf(profile, section).filter((c) => c.target === first.target && c.applied);
      push(defaults, numericRec(first.target, all.filter((c) => c.evidence !== 'preliminary'), db));
      push(early, all.some((c) => c.evidence === 'preliminary') ? numericRec(first.target, all.filter((c) => c.evidence === 'preliminary'), db) : null);
      continue;
    }
    for (const [list, bucket] of [[solid, defaults], [prelim, early]] as const) {
      if (!list.length) continue;
      const seen = new Set<string>();
      const lines = list.filter((c) => (seen.has(c.markerId) ? false : (seen.add(c.markerId), true))).map((c) => why(c, db));
      bucket.push({ id: `${first.target}|${first.value}`, target: first.target, op: first.op, value: first.value,
        evidence: lines.reduce<Evidence>((e, l) => best(e, l.evidence), 'preliminary'), why: lines });
    }
  }
  const order = (a: DnaRec, b: DnaRec) => RANK[b.evidence] - RANK[a.evidence] || b.why.length - a.why.length || a.id.localeCompare(b.id);
  return { section, defaults: defaults.sort(order), early: early.filter((e) => !defaults.some((d) => d.id === e.id)).sort(order) };
}

function push(list: DnaRec[], rec: DnaRec | null) { if (rec) list.push(rec); }

function numericRec(target: string, cs: Contribution[], db?: MarkerSourceDb): DnaRec | null {
  if (!cs.length) return null;
  const c = combine(cs);
  if (!c) return null;
  const op: MarkerEffect['op'] = c.set !== undefined ? 'set' : c.max !== undefined ? 'max' : c.min !== undefined ? 'min' : 'add';
  const value = c.set ?? (op === 'max' ? c.max! : op === 'min' ? c.min! : c.add);
  const seen = new Set<string>();
  const lines = cs.filter((x) => (seen.has(x.markerId) ? false : (seen.add(x.markerId), true))).map((x) => why(x, db));
  return { id: target, target, op, value, num: c, evidence: lines.reduce<Evidence>((e, l) => best(e, l.evidence), 'preliminary'), why: lines };
}

/* ---------------------------------------------------------------- numeric helpers */

export interface DnaNumberResult { baseline: number; amount: number; rec: DnaRec }

/**
 * The DNA-driven value of a numeric target on the caller's baseline (strong and moderate evidence only). null = DNA does not change it.
 * Same arithmetic as lib/dna/resolve.ts: value = set ?? baseline + add, raised to `min`, capped at `max`.
 * Because the baseline is the caller's, a pregnancy limit (caffeine 200 mg) stays the lower of the two.
 */
export function numberFor(recs: SectionRecs, target: string, baseline: number, scale = 1): DnaNumberResult | null {
  const rec = recs.defaults.find((r) => r.target === target && r.num);
  const n = rec?.num;
  if (!rec || !n) return null;
  let v = n.set !== undefined ? n.set * scale : baseline + n.add * scale;
  if (n.min !== undefined) v = Math.max(v, n.min * scale);
  if (n.max !== undefined) v = Math.min(v, n.max * scale);
  v = Math.round(v * 10) / 10;
  return v === baseline ? null : { baseline, amount: v, rec };
}

/* ---------------------------------------------------------------- nutrition targets the food DB has no key for */

export interface NutritionExtras {
  /** mg/day, baseline EFSA 400 (200 in pregnancy): DNA can only lower it */
  caffeineMgMax: DnaNumberResult | null;
  /** g/day of free sugars, baseline WHO 10 % of energy */
  addedSugarGMax: DnaNumberResult | null;
  /** mg/day EPA + DHA, baseline EFSA AI 250 mg */
  dhaEpaMg: DnaNumberResult | null;
}
export const CAFFEINE_BASE_MG = 400;
export const CAFFEINE_PREGNANT_MG = 200;
export const DHA_EPA_BASE_MG = 250;
export const FREE_SUGAR_PCT = 10;

export function nutritionExtras(profile: DnaProfile | null | undefined, opts: { kcal?: number; pregnant?: boolean } = {}, db?: MarkerSourceDb): NutritionExtras {
  const recs = recommend(profile, 'nutrition', db);
  const sugarBase = opts.kcal ? Math.round((opts.kcal * FREE_SUGAR_PCT) / 100 / 4) : null;
  return {
    caffeineMgMax: numberFor(recs, 'nutrition.targets.caffeineMgMax', opts.pregnant ? CAFFEINE_PREGNANT_MG : CAFFEINE_BASE_MG),
    addedSugarGMax: sugarBase ? numberFor(recs, 'nutrition.targets.addedSugarGMax', sugarBase) : null,
    dhaEpaMg: numberFor(recs, 'nutrition.targets.dhaEpaMg', DHA_EPA_BASE_MG),
  };
}

/* ---------------------------------------------------------------- sleep */

export interface SleepDna { shiftMin?: DnaNumberLike; caffeineHours?: DnaNumberLike; lastMealHours?: DnaNumberLike }
type DnaNumberLike = ReturnType<typeof import('../sleep.ts').dnaNumber>;

/**
 * The three DNA sleep targets, exactly as the engine resolved them (behaviour of the sleep window is unchanged; lib/sleep.ts clamps
 * the chronotype shift and labels it weak evidence). Routed through here so every section reads DNA from one place.
 */
export function sleepTargets(profile: DnaProfile | null | undefined, toNumber: (t: DnaProfile['targets'][string] | undefined) => DnaNumberLike): SleepDna | undefined {
  if (!profile) return undefined;
  return {
    shiftMin: toNumber(profile.targets['sleep.chronotypeShiftMin']),
    caffeineHours: toNumber(profile.targets['sleep.caffeineCutoffHoursBeforeBed']),
    lastMealHours: toNumber(profile.targets['nutrition.lateMealCutoffHoursBeforeBed']),
  };
}
