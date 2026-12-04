import { isUsable } from './normalise.ts';
import type { ResolvedCall } from './normalise.ts';
import type { Marker } from './types.ts';

/**
 * Composite markers (haplotype/diplotype entries such as APOE, HFE, NAT2): their `when` rules use variables
 * that are computed from several SNPs. A composite is evaluated ONLY when every component SNP has a usable call;
 * a partly tested composite yields nothing (it is reported in the "not tested" list instead), so APOE can never come out as "normal".
 * Allele letters are on the forward strand, as in the marker DB.
 */

export interface CompositeResult {
  vars: Record<string, number>;
  /** call label, e.g. "e3/e4"; matches a key of marker.genotypes when one exists */
  label: string;
  /** extra caveat to show with this call */
  note?: string;
}

type Counter = (rsid: string, allele: string) => number;
type Evaluator = (n: Counter, marker: Marker) => CompositeResult | null;

const pickKey = (m: Marker, ...candidates: (string | RegExp)[]): string | undefined => {
  const keys = Object.keys(m.genotypes ?? {});
  for (const c of candidates) {
    const hit = typeof c === 'string' ? keys.find((k) => k === c) : keys.find((k) => c.test(k));
    if (hit) return hit;
  }
  return undefined;
};

const EVALUATORS: Record<string, Evaluator> = {
  APOE_haplotype(n) {
    const e4 = n('rs429358', 'C'); // e4 carries C at rs429358
    const e2 = n('rs7412', 'T');   // e2 carries T at rs7412
    const e3 = 2 - e4 - e2;
    if (e3 < 0) return null;       // impossible combination (e.g. CC + TT): do not call
    const alleles = [...Array(e2).fill('e2'), ...Array(e3).fill('e3'), ...Array(e4).fill('e4')] as string[];
    const label = `${alleles[0]}/${alleles[1]}`;
    const ambiguous = e2 === 1 && e4 === 1;
    return {
      vars: { e4copies: e4, e2copies: e2 }, label,
      note: ambiguous ? 'Unphased: the same SNP pattern is also compatible with e1/e3 (very rare); e2/e4 is the usual reading.' : undefined,
    };
  },
  HFE_genotype(n, m) {
    const c282y = n('rs1800562', 'A'); const h63d = n('rs1799945', 'G'); const s65c = n('rs1800730', 'T');
    const compound = c282y === 1 && (h63d >= 1 || s65c >= 1) ? 1 : 0;
    let label: string;
    if (c282y === 2) label = 'C282Y/C282Y';
    else if (compound && h63d >= 1) label = 'C282Y/H63D';
    else if (compound) label = 'C282Y/S65C';
    else if (c282y === 1) label = 'C282Y/wt';
    else if (h63d === 2) label = 'H63D/H63D';
    else label = h63d === 0 && s65c === 0 ? 'none' : `H63D x${h63d}, S65C x${s65c}`;
    return { vars: { c282yCopies: c282y, h63dCopies: h63d, s65cCopies: s65c, compoundHet: compound }, label: pickKey(m, label) ?? label };
  },
  NAT2_haplotype(n, m) {
    const slow = n('rs1801280', 'C') + n('rs1799930', 'A') + n('rs1799931', 'A');
    const label = pickKey(m, slow >= 2 ? /^slow/ : slow === 1 ? /^intermediate/ : /^rapid/) ?? `${slow} slow allele(s)`;
    return { vars: { slowCopies: slow }, label };
  },
};

export const hasComposite = (id: string): boolean => id in EVALUATORS;

/**
 * Evaluate a composite. Returns null when it cannot be called: no evaluator, a component SNP missing/no-call/mismatched,
 * or an impossible combination. `calls` holds the resolved call of every component rsID.
 */
export function evaluateComposite(marker: Marker, calls: ReadonlyMap<string, ResolvedCall>): CompositeResult | null {
  const ev = EVALUATORS[marker.id];
  if (!ev) return null;
  for (const r of marker.rsids ?? []) if (!isUsable(calls.get(r))) return null;
  const n: Counter = (rsid, allele) => {
    const c = calls.get(rsid);
    return isUsable(c) ? (c.a === allele ? 1 : 0) + (c.b === allele ? 1 : 0) : 0;
  };
  // every rsid an evaluator touches must be one of marker.rsids (guards against DB edits that drop a component)
  const touched = new Set<string>();
  const probe: Counter = (rsid) => { touched.add(rsid); return 0; };
  ev(probe, marker);
  for (const r of touched) if (!(marker.rsids ?? []).includes(r)) return null;
  return ev(n, marker);
}
