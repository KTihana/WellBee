import { evaluateComposite } from './composites.ts';
import { buildNotTested } from './notTested.ts';
import { isUsable, resolveCall } from './normalise.ts';
import type { ResolvedCall } from './normalise.ts';
import type { PackedGenotypes } from './packed.ts';
import { GLOBAL_WHEN_VARS, evalWhen, parseWhen } from './when.ts';
import type { WhenAst } from './when.ts';
import type {
  CallStatus, Contribution, DnaProfile, DnaTrace, ListEntry, Marker, MarkerDb, MarkerEffect, MarkerGenotype, MarkerResult, NumericTarget, ProfileCtx,
} from './types.ts';

export const ENGINE_VERSION = '1.1.0';

const NUMERIC_OPS = new Set(['add', 'set', 'min', 'max']);
const RANK = { preliminary: 0, moderate: 1, strong: 2 } as const;

/** A marker the engine may use at all. Hidden / unverified / unreliable-direction / non-callable markers are never evaluated or shown. */
export function isEligible(m: Marker): boolean {
  if (m.hidden || m.notCallable === true || m.type === 'limitation' || m.status === 'unverified') return false;
  if (m.type !== 'haplotype' && m.directionVerified === false) return false;
  return true;
}

/** Pregnancy hard stops for the DNA layer: a genotype can never raise preformed vitamin A or the caffeine ceiling while trying/pregnant. */
export function pregnancyBlock(c: { target: string; op: string; value: number | string }, mode: ProfileCtx['pregnancyMode']): boolean {
  if (mode === 'off') return false;
  if (c.target === 'nutrition.targets.vitAMcgRae' && c.op === 'add' && typeof c.value === 'number' && c.value > 0) return true;
  // the caffeine ceiling may only be tightened by DNA (`max` ops); raising or setting it is blocked
  if (c.target === 'nutrition.targets.caffeineMgMax' && (c.op === 'add' || c.op === 'set')) return true;
  if (typeof c.value === 'string' && /preformed_vitamin_a|retinol_supplement|vitamin_a_supplement/.test(c.value) && (c.op === 'prefer' || c.op === 'suggest')) return true;
  return false;
}

const whenCache = new Map<string, WhenAst>();
function whenAst(src: string, vars: ReadonlySet<string>, key: string): WhenAst {
  const k = `${key}|${src}`;
  let ast = whenCache.get(k);
  if (!ast) { ast = parseWhen(src, vars); whenCache.set(k, ast); }
  return ast;
}

function genotypeInfo(m: Marker, key: string | undefined): { label?: string; interpretation?: string } {
  const g = key !== undefined ? m.genotypes?.[key] : undefined;
  if (!g) return {};
  if (typeof g === 'string') return { interpretation: g };
  const o = g as MarkerGenotype;
  return { label: o.label, interpretation: o.interpretation };
}

export function buildDnaProfile(genotypes: PackedGenotypes, db: MarkerDb, ctx: ProfileCtx): DnaProfile {
  const opts = { sex: ctx.sex, forwardStrand: genotypes.forwardStrand };
  const byRsid = new Map<string, Marker>();
  for (const m of db.markers) if (m.rsid && m.type !== 'haplotype') byRsid.set(m.rsid, m);

  // resolve every SNP of the DB once (hidden ones are resolved too: a composite may need a component that is itself hidden; they are never output)
  const calls = new Map<string, ResolvedCall>();
  const callOf = (rsid: string): ResolvedCall | undefined => {
    let c = calls.get(rsid);
    if (c) return c;
    const raw = genotypes.get(rsid);
    const m = byRsid.get(rsid);
    c = m ? resolveCall(m, rsid, raw, opts) : { rsid, status: raw === undefined ? 'absent' : raw === 0 ? 'nocall' : 'ok' };
    calls.set(rsid, c);
    return c;
  };

  const ldOf = new Map<string, string>();
  const markers: MarkerResult[] = [];
  const contributions: Contribution[] = [];
  const callIssues: Partial<Record<CallStatus, number>> = {};
  let evaluated = 0;
  let called = 0;

  for (const m of db.markers) {
    if (!isEligible(m)) continue;
    // proxy markers (e.g. APOE tag SNP) only when every listed rsID is absent from the chip
    if (m.showOnlyIfAbsent?.length && !m.showOnlyIfAbsent.every((r) => callOf(r)?.status === 'absent')) continue;
    const proxy = !!m.showOnlyIfAbsent?.length;
    evaluated++;

    let vars: Record<string, number> | undefined;
    let result: MarkerResult | undefined;
    let trace: Omit<DnaTrace, 'when' | 'summary' | 'majorityEffect'> | undefined;

    if (m.type === 'haplotype') {
      for (const r of m.rsids ?? []) callOf(r);
      const comp = evaluateComposite(m, calls);
      if (!comp) continue; // not callable: only the "not tested" list may mention it
      const info = genotypeInfo(m, comp.label);
      vars = comp.vars;
      result = {
        id: m.id, gene: m.gene, rsids: m.rsids ?? [], category: m.category, tier: m.tier, evidence: m.evidence, magnitude: m.magnitude ?? 0,
        status: 'ok', genotype: comp.label, label: info.label ?? comp.label, interpretation: info.interpretation,
        caveat: [m.caveat, comp.note].filter(Boolean).join(' ') || undefined, composite: true,
      };
      trace = { kind: 'marker', markerId: m.id, gene: m.gene, rsids: m.rsids ?? [], genotype: comp.label, vars, evidence: m.evidence, tier: m.tier };
    } else {
      if (!m.rsid) continue;
      const c = callOf(m.rsid);
      if (!c || c.status === 'absent') continue; // absent: left out (not-tested list only)
      if (!isUsable(c)) {
        callIssues[c.status as CallStatus] = (callIssues[c.status as CallStatus] ?? 0) + 1;
        markers.push({
          id: m.id, gene: m.gene, rsids: [m.rsid], category: m.category, tier: m.tier, evidence: m.evidence, magnitude: m.magnitude ?? 0,
          status: c.status as CallStatus, proxy: proxy || undefined,
        });
        continue;
      }
      const info = genotypeInfo(m, c.genotype);
      vars = { copies: c.copies ?? 0 };
      const letters = c.b === undefined ? c.a : c.a + c.b;
      result = {
        id: m.id, gene: m.gene, rsids: [m.rsid], category: m.category, tier: m.tier, evidence: m.evidence, magnitude: m.magnitude ?? 0,
        status: c.status as CallStatus, genotype: letters, copies: c.copies, label: info.label ?? letters, interpretation: info.interpretation,
        caveat: m.caveat || undefined, proxy: proxy || undefined, majorityEffect: m.majorityEffect || undefined,
      };
      trace = { kind: 'marker', markerId: m.id, gene: m.gene, rsids: [m.rsid], genotype: letters, copies: c.copies, evidence: m.evidence, tier: m.tier };
      if (c.status === 'strand-flipped') callIssues['strand-flipped'] = (callIssues['strand-flipped'] ?? 0) + 1;
    }
    called++;
    markers.push(result);

    const allowed = new Set([...GLOBAL_WHEN_VARS, ...Object.keys(m.whenVars ?? {})]);
    for (const rule of m.affects) {
      if (!evalWhen(whenAst(rule.when, allowed, m.id), vars)) continue;
      for (const e of rule.effects) {
        const t: DnaTrace = {
          ...trace, when: rule.when, majorityEffect: m.majorityEffect || undefined,
          summary: `${m.gene} ${trace.rsids.join('+')} ${trace.genotype}: ${rule.when} -> ${e.op} ${e.target} ${e.value} (${m.evidence})`,
        };
        contributions.push({ layer: 'dna', target: e.target, op: e.op, value: e.value, markerId: m.id, evidence: m.evidence, trace: t, applied: true });
      }
    }
    // keep ldGroup on the marker for de-duplication below
    if (m.ldGroup) ldOf.set(m.id, m.ldGroup);
  }

  applyGates(contributions, ctx, ldOf);
  const { targets, lists } = combine(contributions);
  const notTested = buildNotTested(db, (rsid) => callOf(rsid));

  const st = genotypes.stats();
  return {
    version: { engine: ENGINE_VERSION, db: db.meta.version, computedAt: ctx.now ?? new Date().toISOString() },
    ctx: { pregnancyMode: ctx.pregnancyMode, sex: ctx.sex },
    markers, targets, lists, contributions, notTested,
    diagnostics: {
      snps: st.snps, noCalls: st.noCalls, build: genotypes.build, markersEvaluated: evaluated, markersCalled: called,
      callIssues, held: contributions.filter((c) => !c.applied).length,
    },
  };
}

/**
 * Marks contributions that are held back (applied=false) and why. Order matters:
 *  1. pregnancy hard stops;  2. `majorityEffect` + preliminary evidence (effect allele common in >50% of Europeans on thin evidence);
 *  3. LD de-duplication: one numeric `add` per (ldGroup, target), the largest, the rest are "supporting";
 *  4. preliminary cap: preliminary numeric `add`s may move a target by at most 50% of what non-preliminary evidence moves it, and never alone.
 */
function applyGates(list: Contribution[], ctx: ProfileCtx, ldOf: ReadonlyMap<string, string>): void {
  const hold = (c: Contribution, why: string) => { c.applied = false; c.heldReason = why; };
  for (const c of list) {
    if (pregnancyBlock(c, ctx.pregnancyMode)) hold(c, 'pregnancy');
    else if (c.trace.majorityEffect && c.evidence === 'preliminary') hold(c, 'majority-preliminary');
  }
  const best = new Map<string, Contribution>();
  for (const c of list) {
    if (!c.applied || c.op !== 'add' || typeof c.value !== 'number') continue;
    const g = ldOf.get(c.markerId);
    if (!g) continue;
    const k = `${g}|${c.target}`;
    const cur = best.get(k);
    if (!cur) best.set(k, c);
    else if (Math.abs(c.value) > Math.abs(cur.value as number)) { hold(cur, 'ld-supporting'); best.set(k, c); } else hold(c, 'ld-supporting');
  }
  const byTarget = new Map<string, Contribution[]>();
  for (const c of list) {
    if (!c.applied || c.op !== 'add' || typeof c.value !== 'number') continue;
    (byTarget.get(c.target) ?? byTarget.set(c.target, []).get(c.target)!).push(c);
  }
  for (const cs of byTarget.values()) {
    const strong = cs.filter((c) => RANK[c.evidence] > 0);
    const prelim = cs.filter((c) => RANK[c.evidence] === 0);
    for (const c of strong) c.appliedValue = c.value as number;
    if (!prelim.length) continue;
    const s = strong.reduce((a, c) => a + (c.value as number), 0);
    const p = prelim.reduce((a, c) => a + (c.value as number), 0);
    if (s === 0) { for (const c of prelim) hold(c, 'preliminary-alone'); continue; }
    const f = Math.abs(p) > 0.5 * Math.abs(s) ? (0.5 * Math.abs(s)) / Math.abs(p) : 1;
    for (const c of prelim) c.appliedValue = (c.value as number) * f;
  }
}

function combine(list: Contribution[]): { targets: Record<string, NumericTarget>; lists: Record<string, ListEntry[]> } {
  const targets: Record<string, NumericTarget> = {};
  const lists: Record<string, ListEntry[]> = {};
  const sets = new Map<string, number[]>();
  const withApplied = new Set(list.filter((c) => c.applied).map((c) => c.target));
  for (const c of list) {
    if (!withApplied.has(c.target)) continue;
    if (NUMERIC_OPS.has(c.op)) {
      const t = (targets[c.target] ??= { add: 0, contributions: [] });
      t.contributions.push(c);
      if (!c.applied || typeof c.value !== 'number') continue;
      if (c.op === 'add') t.add += c.appliedValue ?? c.value;
      else if (c.op === 'min') t.min = t.min === undefined ? c.value : Math.max(t.min, c.value); // floors: strictest = highest
      else if (c.op === 'max') t.max = t.max === undefined ? c.value : Math.min(t.max, c.value); // ceilings: strictest = lowest
      else (sets.get(c.target) ?? sets.set(c.target, []).get(c.target)!).push(c.value);
    } else if (c.applied && typeof c.value === 'string') {
      const arr = (lists[c.target] ??= []);
      let e = arr.find((x) => x.op === c.op && x.value === c.value);
      if (!e) { e = { op: c.op as ListEntry['op'], value: c.value, evidence: c.evidence, traces: [] }; arr.push(e); }
      if (RANK[c.evidence] > RANK[e.evidence]) e.evidence = c.evidence;
      e.traces.push(c.trace);
    }
  }
  for (const [target, vals] of sets) {
    const t = targets[target];
    if (new Set(vals).size === 1) t.set = vals[0]; else t.setConflict = true;
  }
  for (const t of Object.values(targets)) t.add = Math.round(t.add * 1e6) / 1e6;
  return { targets, lists };
}
