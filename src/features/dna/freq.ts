/** How common her genotype is, by Hardy-Weinberg from the effect-allele frequency. Never returns a number for a missing frequency. */
export interface PopFreq { eur?: number | null; global?: number | null }

const valid = (p: unknown): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0 && p < 1;

/** Genotype frequency for `copies` effect alleles: q^2 / 2pq / p^2 (p = effect-allele frequency). null when p is unknown or out of range. */
export function genotypeFrequency(p: number | null | undefined, copies: number | undefined): number | null {
  if (!valid(p) || (copies !== 0 && copies !== 1 && copies !== 2)) return null;
  return copies === 0 ? (1 - p) ** 2 : copies === 1 ? 2 * p * (1 - p) : p * p;
}

export interface Commonness { pct: number; oneIn: number }
export function commonness(f: number | null): Commonness | null {
  if (f == null || !(f > 0)) return null;
  return { pct: f * 100, oneIn: Math.max(1, Math.round(1 / f)) };
}

/** "12%", "4.5%" or "<0.1%". */
export function formatPct(pct: number): string {
  if (pct < 0.1) return '<0.1%';
  if (pct < 10) return `${Math.round(pct * 10) / 10}%`;
  return `${Math.round(pct)}%`;
}
