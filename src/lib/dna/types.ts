/** Shared types of the DNA engine. Types only (erased at runtime). Docs: docs/dna-engine.md. */

export type BuildId = 'GRCh37' | 'GRCh38' | 'unknown';
export type FormatId = 'myheritage' | '23andme' | 'ancestry' | 'ftdna' | 'livingdna' | 'vcf';
export type PregnancyMode = 'off' | 'trying' | 'pregnant';
export type Sex = 'female' | 'male' | 'unknown';

export interface ParseSummary {
  format: FormatId;
  chip?: string;
  build: BuildId;
  /** lines in the file (including headers) */
  lines: number;
  /** genotype rows read */
  rows: number;
  /** distinct SNPs stored in the packed blob */
  snps: number;
  noCalls: number;
  indels: number;
  /** single-allele calls (male X, MT, haploid VCF) */
  hemizygous: number;
  duplicates: number;
  /** duplicates that disagreed (stored as no-calls) */
  conflicts: number;
  /** rows without a usable ID or genotype (VCF lines without rsID, malformed lines) */
  skipped: number;
}

export class DnaParseError extends Error {
  readonly code: 'unrecognised' | 'empty' | 'archive' | 'too-large';
  constructor(code: DnaParseError['code'], message: string) {
    super(message);
    this.name = 'DnaParseError';
    this.code = code;
  }
}

/* ---------------------------------------------------------------- marker database (src/data/dna/markers.json) */

export interface MarkerGenotype { copies?: number; label?: string; interpretation?: string; }
export interface MarkerEffect { op: 'add' | 'set' | 'min' | 'max' | 'prefer' | 'avoid' | 'flag' | 'suggest'; target: string; value: number | string; }
export interface MarkerRule { when: string; effects: MarkerEffect[]; }

export interface Marker {
  id: string;
  type?: 'haplotype' | 'limitation';
  rsid?: string;
  rsids?: string[];
  gene: string;
  variant?: string;
  chr?: string;
  pos37?: number | null;
  alleles?: string[];
  otherAllele?: string;
  effectAllele?: string;
  palindromic?: boolean;
  category: string;
  tier: string;
  evidence: 'strong' | 'moderate' | 'preliminary';
  magnitude?: number;
  genotypes?: Record<string, MarkerGenotype | string>;
  caveat?: string;
  directionVerified?: boolean;
  status?: string;
  ldGroup?: string | null;
  affects: MarkerRule[];
  whenVars?: Record<string, string>;
  hidden?: boolean;
  notCallable?: boolean;
  callable?: boolean;
  majorityEffect?: boolean;
  showOnlyIfAbsent?: string[];
}

export interface MarkerDb {
  meta: { version: string; build?: string; whenVariables?: string[] } & Record<string, unknown>;
  markers: Marker[];
}

/* ---------------------------------------------------------------- profile (output of buildDnaProfile) */

export type CallStatus =
  | 'ok' | 'strand-flipped' | 'nocall' | 'indel' | 'nonbiallelic' | 'allele-mismatch'
  | 'ambiguous-strand' | 'sex-mismatch' | 'unreliable';
export const USABLE_STATUS: ReadonlySet<CallStatus> = new Set<CallStatus>(['ok', 'strand-flipped']);

export interface ProfileCtx {
  pregnancyMode: PregnancyMode;
  sex: Sex;
  /** ISO timestamp for `version.computedAt`; defaults to now (pass a fixed value for deterministic tests) */
  now?: string;
}

/** The "Why?" payload: points back to the evidence. */
export interface DnaTrace {
  kind: 'marker';
  markerId: string;
  gene: string;
  /** one rsID for a SNP, several for a composite (APOE, HFE ...) */
  rsids: string[];
  /** her genotype as letters on the forward strand, e.g. "AG"; composites: the call label (e.g. "e3/e4") */
  genotype: string;
  copies?: number;
  /** composite variables that fed the rule (e4copies ...) */
  vars?: Record<string, number>;
  evidence: 'strong' | 'moderate' | 'preliminary';
  tier: string;
  when: string;
  summary: string;
  /** true when this contribution is flagged `majorityEffect` in the marker DB (effect allele > 50% in Europeans) */
  majorityEffect?: boolean;
}

export interface Contribution {
  layer: 'dna';
  target: string;
  op: MarkerEffect['op'];
  value: number | string;
  markerId: string;
  evidence: 'strong' | 'moderate' | 'preliminary';
  trace: DnaTrace;
  /** how the engine treated it */
  applied: boolean;
  /** why not applied: 'ld-supporting' | 'preliminary-alone' | 'majority-preliminary' | 'pregnancy' */
  heldReason?: string;
  /** numeric add only: portion counted after the preliminary cap (equals value when uncapped) */
  appliedValue?: number;
}

export interface NumericTarget {
  add: number;
  min?: number;
  max?: number;
  /** equal `set` values collapse to one number; conflicting ones set `setConflict` and leave `set` undefined */
  set?: number;
  setConflict?: boolean;
  contributions: Contribution[];
}

export interface ListEntry {
  op: 'prefer' | 'avoid' | 'flag' | 'suggest';
  value: string;
  evidence: 'strong' | 'moderate' | 'preliminary';
  traces: DnaTrace[];
}

export interface MarkerResult {
  id: string;
  gene: string;
  rsids: string[];
  category: string;
  tier: string;
  evidence: 'strong' | 'moderate' | 'preliminary';
  magnitude: number;
  status: CallStatus;
  /** letters on the forward strand ("AG", "T" hemizygous) or the composite call label ("e3/e4"); absent when status is not usable */
  genotype?: string;
  copies?: number;
  label?: string;
  interpretation?: string;
  caveat?: string;
  composite?: boolean;
  /** shown only because a proxy rule allowed it (showOnlyIfAbsent) */
  proxy?: boolean;
  majorityEffect?: boolean;
}

export interface NotTestedEntry {
  id: string;
  name: string;
  /** the markers of this test that are missing or unusable */
  missing: string[];
  reason: 'absent' | 'partial' | 'no-call';
  /** the clinical test that answers it */
  test: string;
}

export interface DnaProfile {
  version: { engine: string; db: string; computedAt: string };
  ctx: { pregnancyMode: PregnancyMode; sex: Sex };
  markers: MarkerResult[];
  /** numeric targets: nutrition.targets.*, sleep.*, ... in the shared target vocabulary */
  targets: Record<string, NumericTarget>;
  /** list targets: diet.prefer, diet.avoid, supplements.suggest, alerts.health, labs.watch, ... */
  lists: Record<string, ListEntry[]>;
  /** every contribution, applied or held, for the "What my DNA changed" view */
  contributions: Contribution[];
  /** the ONLY place absent markers appear */
  notTested: NotTestedEntry[];
  /** counts only, never genotypes */
  diagnostics: {
    snps: number; noCalls: number; build: BuildId; markersEvaluated: number; markersCalled: number;
    callIssues: Partial<Record<CallStatus, number>>; held: number;
  };
}
