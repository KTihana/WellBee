import type { Contribution, DnaProfile, Marker, MarkerResult, NotTestedEntry } from '../../lib/dna/types.ts';
import { USABLE_STATUS } from '../../lib/dna/types.ts';
import { NOT_TESTED_CATALOGUE } from '../../lib/dna/notTested.ts';
import targetsJson from '../../data/dna/targets.json';
import { parseWhen, evalWhen, GLOBAL_WHEN_VARS } from '../../lib/dna/when.ts';
import { COMPOSITE_NOT_TESTED, CONCERN_TARGETS, EVIDENCE_RANK, FAVOURABLE_TARGETS, MODULE_ORDER, NOT_CALLABLE_GENES, ALWAYS_NOT_TESTED, moduleOf, sectionOf } from './config.ts';
import type { ModuleId, SectionId } from './config.ts';
import type { PopFreq } from './freq.ts';
import type { TextHost } from './text.ts';

const TARGETS = (targetsJson as { targets: Record<string, unknown> }).targets;

/** A marker-database entry as the UI reads it (fields beyond the engine's `Marker` type). */
export type DbMarker = Marker & TextHost & {
  effectKind?: 'risk' | 'protective' | 'modifier' | 'carrier' | 'pgx'; // 'pgx' only for old data; no medicine markers are bundled
  popFreq?: PopFreq & { kind?: string };
  sources?: { type: string; label: string; url: string | null }[];
};

/** One callable result, joined with its marker-DB entry. */
export interface Row {
  id: string;
  gene: string;
  rsids: string[];
  section: SectionId;
  category: string;
  tier: string;
  evidence: 'strong' | 'moderate' | 'preliminary';
  magnitude: number;
  genotype: string;
  copies?: number;
  label?: string;
  interpretation?: string;
  caveat?: string;
  composite: boolean;
  majority: boolean;
  /** how her genotype reads: from the rules it triggers, not from the evidence level */
  kind?: 'strength' | 'sensitivity';
  effectKind?: DbMarker['effectKind'];
  db?: DbMarker;
  /** translated marker texts (later); read through markerText() */
  i18n?: TextHost['i18n'];
  /** lower-case haystack for plain-words search */
  hay: string;
}

export interface ChangeLine {
  key: string;
  module: ModuleId;
  target: string;
  op: Contribution['op'];
  value: number | string;
  markerIds: string[];
}

export interface DnaView {
  rows: Row[];
  byId: Map<string, Row>;
  bySection: Map<SectionId, Row[]>;
  strengths: Row[];
  sensitivities: Row[];
  changes: { module: ModuleId; lines: ChangeLine[] }[];
  changeCount: number;
  /** engine entries plus the ones this view suppresses (never guess); ids map to `dna.nt.<id>` texts */
  notTested: NotTestedItem[];
  /** ids of markers that are never shown standalone (composite parts, uncallable composites, CYP2D6) */
  hiddenIds: Set<string>;
}

export interface NotTestedItem { id: string; name: string; test: string }

const rank = (r: Row) => EVIDENCE_RANK[r.evidence] * 10 + r.magnitude;
const byScore = (a: Row, b: Row) => rank(b) - rank(a) || a.gene.localeCompare(b.gene);

export function toRow(m: MarkerResult, db: DbMarker | undefined): Row | null {
  if (!USABLE_STATUS.has(m.status) || !m.genotype) return null;
  const section = sectionOf(m.category, m.tier);
  if (!section) return null; // a removed / unknown category (stale cached profile): not shown
  const composite = !!m.composite || db?.type === 'haplotype';
  return {
    id: m.id, gene: m.gene, rsids: m.rsids, section, category: m.category, tier: m.tier,
    evidence: m.evidence, magnitude: m.magnitude ?? 0, genotype: m.genotype, copies: m.copies, label: m.label, interpretation: m.interpretation,
    caveat: m.caveat, composite, majority: !!m.majorityEffect || !!db?.majorityEffect, effectKind: db?.effectKind, db, i18n: db?.i18n,
    hay: [m.gene, m.id, ...m.rsids, m.label, m.interpretation, db?.variant, m.category.replace(/[._]/g, ' '), m.genotype].filter(Boolean).join(' ').toLowerCase(),
  };
}

/** rsID -> composite id, for every SNP that is a component of a composite (APOE, CYP2C19, DPYD ...). */
export function partOfMap(db: DbMarker[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of db) if (m.type === 'haplotype') for (const r of m.rsids ?? []) out.set(r, m.id);
  return out;
}

/** A composite is shown only when the DB says it is callable (and the engine only emits it when every component SNP was called). */
export const compositeAllowed = (m: DbMarker | undefined): boolean => !!m && m.callable !== false && !m.notCallable && !m.hidden;

/**
 * Markers that must never appear as a standalone row (not in sections, search, traits):
 * components of any composite, composites that are not callable on the chip, and genes that arrays cannot call (CYP2D6).
 */
export function hiddenMarkerIds(db: DbMarker[]): Set<string> {
  const parts = partOfMap(db);
  const out = new Set<string>();
  for (const m of db) {
    if (m.type === 'haplotype') { if (!compositeAllowed(m)) out.add(m.id); continue; }
    if (m.rsid && parts.has(m.rsid)) out.add(m.id);
    if (NOT_CALLABLE_GENES.has(m.gene)) out.add(m.id);
  }
  return out;
}

/** For each copy count 0/1/2: does a genotype with that many effect alleles trigger a "pay attention" rule? null = cannot tell. */
export function concernByCopies(m: DbMarker | undefined): [boolean, boolean, boolean] | null {
  if (!m || m.type || Object.keys(m.whenVars ?? {}).length) return null;
  const allowed = new Set(GLOBAL_WHEN_VARS);
  try {
    const fired = ([0, 1, 2] as const).map((c) => m.affects.filter((r) => evalWhen(parseWhen(r.when, allowed), { copies: c }))
      .flatMap((r) => r.effects));
    const concern = fired.map((e) => e.some((x) => CONCERN_TARGETS.has(x.target) || (x.op === 'add' && typeof x.value === 'number' && x.value > 0 && x.target.startsWith('nutrition.targets.'))));
    const fav = fired.map((e) => e.some((x) => FAVOURABLE_TARGETS.has(x.target)));
    return [concern[0] && !fav[0], concern[1] && !fav[1], concern[2] && !fav[2]];
  } catch { return null; }
}

/** Strength / sensitivity from the rules her genotype triggers (so LCT GG, "lactase non-persistence", is a sensitivity). */
export function classify(r: Row): 'strength' | 'sensitivity' | undefined {
  if (r.composite || r.copies === undefined || !OVERVIEW_TIERS.has(r.tier) || r.evidence === 'preliminary') return undefined;
  const c = concernByCopies(r.db);
  const copies = Math.min(2, r.copies);
  if (!c) return r.effectKind === 'protective' && copies >= 1 ? 'strength' : undefined;
  if (c[copies]) return 'sensitivity';
  const anyConcern = c.some(Boolean);
  if (r.effectKind === 'protective' && copies >= 1) return 'strength';
  if (anyConcern && r.effectKind !== 'protective' && (r.magnitude >= 2 || hasFavourableRule(r))) return 'strength';
  return undefined;
}
const hasFavourableRule = (r: Row): boolean => !!r.db?.affects.some((x) => x.effects.some((e) => FAVOURABLE_TARGETS.has(e.target)));

const OVERVIEW_TIERS = new Set(['trait', 'health']);

export function strengthsAndSensitivities(rows: Row[]): { strengths: Row[]; sensitivities: Row[] } {
  const sensitivities = rows.filter((r) => r.kind === 'sensitivity' && r.interpretation && !(r.majority && (r.copies ?? 0) >= 1)).sort(byScore).slice(0, 5);
  const strengths = rows.filter((r) => r.kind === 'strength' && r.interpretation).sort(byScore).slice(0, 5);
  return { strengths, sensitivities };
}

/** Every applied DNA contribution, grouped per app module. Numeric targets are merged into one line (the engine's combined value). */
export function buildChanges(profile: DnaProfile, hidden: ReadonlySet<string> = new Set(), known?: ReadonlySet<string>): { module: ModuleId; lines: ChangeLine[] }[] {
  const lines = new Map<string, ChangeLine>();
  for (const c of profile.contributions) {
    if (!c.applied || hidden.has(c.markerId) || (known && !known.has(c.markerId)) || !TARGETS[c.target]) continue; // stale contributions (removed markers / targets) never show
    if (typeof c.value === 'number') {
      const key = `${c.target}|num`;
      let line = lines.get(key);
      if (!line) lines.set(key, line = { key, module: moduleOf(c.target), target: c.target, op: c.op, value: c.value, markerIds: [] });
      if (!line.markerIds.includes(c.markerId)) line.markerIds.push(c.markerId);
    } else {
      const key = `${c.target}|${c.op}|${c.value}`;
      const line = lines.get(key) ?? { key, module: moduleOf(c.target), target: c.target, op: c.op, value: c.value, markerIds: [] };
      lines.set(key, line);
      if (!line.markerIds.includes(c.markerId)) line.markerIds.push(c.markerId);
    }
  }
  // numeric lines show the engine's combined result (sums, caps, strictest-wins), not a single contribution
  const out: ChangeLine[] = [];
  for (const line of lines.values()) {
    if (typeof line.value === 'number') {
      const t = profile.targets[line.target];
      if (t) {
        const parts: ChangeLine[] = [];
        if (t.set !== undefined) parts.push({ ...line, key: `${line.key}|set`, op: 'set', value: t.set });
        if (t.min !== undefined) parts.push({ ...line, key: `${line.key}|min`, op: 'min', value: t.min });
        if (t.max !== undefined) parts.push({ ...line, key: `${line.key}|max`, op: 'max', value: t.max });
        if (t.add) parts.push({ ...line, key: `${line.key}|add`, op: 'add', value: t.add });
        if (parts.length) { out.push(...parts); continue; }
      }
    }
    out.push(line);
  }
  const mods = new Map<ModuleId, ChangeLine[]>();
  for (const l of out) mods.set(l.module, [...(mods.get(l.module) ?? []), l]);
  return MODULE_ORDER.filter((m) => mods.has(m)).map((module) => ({
    module,
    lines: (mods.get(module) as ChangeLine[]).sort((a, b) => Number(typeof b.value === 'number') - Number(typeof a.value === 'number') || a.target.localeCompare(b.target) || String(a.value).localeCompare(String(b.value))),
  }));
}

/** What one marker changes in the app (its own applied contributions). */
export function changesForMarker(profile: DnaProfile, markerId: string): ChangeLine[] {
  const seen = new Set<string>();
  const out: ChangeLine[] = [];
  for (const c of profile.contributions) {
    if (c.markerId !== markerId || !c.applied) continue;
    const value = typeof c.value === 'number' ? (c.appliedValue ?? c.value) : c.value;
    const key = `${c.target}|${c.op}|${value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, module: moduleOf(c.target), target: c.target, op: c.op, value, markerIds: [markerId] });
  }
  return out.sort((a, b) => MODULE_ORDER.indexOf(a.module) - MODULE_ORDER.indexOf(b.module));
}

export function buildView(profile: DnaProfile, db: DbMarker[], nt: { name: (id: string, fallback: string) => string; test: (id: string, fallback: string) => string } = { name: (_i, f) => f, test: (_i, f) => f }): DnaView {
  const dbById = new Map(db.map((m) => [m.id, m]));
  const hiddenIds = hiddenMarkerIds(db);
  // a cached profile may predate the current marker list: markers the list no longer has are not shown (their genotypes stay stored)
  const rows = profile.markers.filter((m) => dbById.has(m.id) && !hiddenIds.has(m.id)).map((m) => toRow(m, dbById.get(m.id))).filter((r): r is Row => r !== null);
  for (const r of rows) r.kind = classify(r);
  rows.sort(byScore);
  const bySection = new Map<SectionId, Row[]>();
  for (const r of rows) bySection.set(r.section, [...(bySection.get(r.section) ?? []), r]);
  const changes = buildChanges(profile, hiddenIds, new Set(dbById.keys()));

  const ids = new Map<string, NotTestedItem>();
  const catalogue = new Set(NOT_TESTED_CATALOGUE.map((x) => x.id));
  for (const n of profile.notTested) if (catalogue.has(n.id)) ids.set(n.id, { id: n.id, name: nt.name(n.id, n.name), test: nt.test(n.id, n.test) });
  const extra = [...ALWAYS_NOT_TESTED, ...db.filter((m) => m.type === 'haplotype' && !compositeAllowed(m)).map((m) => COMPOSITE_NOT_TESTED[m.id]).filter(Boolean)];
  for (const id of extra) if (!ids.has(id)) ids.set(id, { id, name: nt.name(id, id), test: nt.test(id, '') });
  return {
    rows, byId: new Map(rows.map((r) => [r.id, r])), bySection,
    ...strengthsAndSensitivities(rows),
    changes, changeCount: changes.reduce((n, g) => n + g.lines.length, 0),
    notTested: [...ids.values()], hiddenIds,
  };
}
