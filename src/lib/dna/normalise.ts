import { A_HEMI, A_OTHER, alleleLetter, codeOfLetter, complementCode, genotypeAlleles } from './alleles.ts';
import type { CallStatus, Marker, Sex } from './types.ts';
import { USABLE_STATUS } from './types.ts';

/**
 * Normalisation of one stored genotype against one marker (docs/dna-engine.md section 3): no-calls, indels, strand,
 * palindromic SNPs, hemizygous X / MT. Alleles of the marker DB are on the forward (+) strand.
 */

export interface ResolvedCall {
  rsid: string;
  /** 'absent' = the file did not contain this rsID (the only place that is surfaced is the "not tested" list) */
  status: CallStatus | 'absent';
  /** alleles as letters on the marker's strand (after a strand flip); b is undefined for a hemizygous call */
  a?: string;
  b?: string;
  /** copies of the marker's effect allele */
  copies?: number;
  /** key into marker.genotypes when one matches (e.g. "AG"), else the letters */
  genotype?: string;
}

export const isUsable = (c: ResolvedCall | undefined): c is ResolvedCall & { a: string } =>
  !!c && c.status !== 'absent' && USABLE_STATUS.has(c.status) && c.a !== undefined;

const PAR1_END = 2_699_520;
const PAR2_START = 154_931_044;

export function resolveCall(
  marker: Marker, rsid: string, genotype: number | undefined, opts: { sex: Sex; forwardStrand: boolean },
): ResolvedCall {
  const out: ResolvedCall = { rsid, status: 'absent' };
  if (genotype === undefined) return out;
  if (genotype === 0) return { ...out, status: 'nocall' };
  const alleles = marker.alleles ?? [];
  if (alleles.length !== 2 || alleles.some((a) => a.length !== 1)) return { ...out, status: 'indel' }; // multi-base markers are not matched against SNP calls
  const [c1, c2] = genotypeAlleles(genotype);
  const hemi = c2 === A_HEMI;
  const obs = hemi ? [c1] : [c1, c2];
  if (obs.includes(A_OTHER)) return { ...out, status: 'nonbiallelic' };

  const set = alleles.map(codeOfLetter);
  const palindromic = complementCode(set[0]) === set[1];
  const fits = (codes: number[]) => codes.every((c) => set.includes(c));
  // indel calls (II/DD/I/D) are only matched by markers that themselves use I/D alleles; SNP markers never see them
  if (obs.some((c) => c === 5 || c === 6) && !fits(obs)) return { ...out, status: 'indel' };
  let status: CallStatus;
  let codes = obs;
  if (fits(obs)) status = palindromic && !opts.forwardStrand ? 'ambiguous-strand' : 'ok';
  else if (!palindromic && fits(obs.map(complementCode))) { codes = obs.map(complementCode); status = 'strand-flipped'; }
  else status = 'allele-mismatch';
  if (status === 'ambiguous-strand' || status === 'allele-mismatch') return { ...out, status };

  // chromosome-specific plausibility
  const chr = marker.chr ?? '';
  let letters = codes.map(alleleLetter);
  if (chr === 'MT') {
    if (!hemi && codes[0] !== codes[1]) return { ...out, status: 'unreliable' }; // heteroplasmy / array artefact: do not call
    letters = [letters[0]];
  } else if (chr === 'X') {
    const pos = marker.pos37 ?? 0;
    const par = pos > 0 && (pos <= PAR1_END || pos >= PAR2_START);
    if (!par) {
      if (hemi && opts.sex === 'female') return { ...out, status: 'sex-mismatch' };
      if (!hemi && opts.sex === 'male' && codes[0] !== codes[1]) return { ...out, status: 'sex-mismatch' };
    }
  } else if (hemi) {
    return { ...out, status: 'unreliable' }; // single-allele call on an autosome is not a valid diploid result
  }

  const eff = marker.effectAllele;
  const copies = eff ? letters.filter((l) => l === eff).length : undefined;
  const [x, y] = letters;
  const keys = marker.genotypes ?? {};
  const key = y === undefined ? x : keys[x + y] !== undefined ? x + y : keys[y + x] !== undefined ? y + x : x + y;
  return { rsid, status, a: x, b: y, copies, genotype: key };
}
