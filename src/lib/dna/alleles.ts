/**
 * Allele codes, genotype bytes and rsID keys. Pure, no DOM/Node APIs, erasable TypeScript only
 * (Node 24 runs these files directly through type stripping for scripts/dna/build-package.mjs).
 *
 * One stored genotype = one byte: low nibble allele 1, high nibble allele 2.
 *   0 = no allele (no-call), 1 A, 2 C, 3 G, 4 T, 5 I (insertion), 6 D (deletion), 7 other (multi-base, odd symbol),
 *   15 = "hemizygous": only one allele was reported (male X, MT, haploid VCF); sits in the high nibble.
 * Diploid bytes are canonical (low <= high), so AG and GA are the same byte. Byte 0 is a no-call.
 */

export const A_NONE = 0;
export const A_OTHER = 7;
export const A_HEMI = 15;
const LETTERS = ['', 'A', 'C', 'G', 'T', 'I', 'D', '?'];
const COMPLEMENT = [0, 4, 3, 2, 1, 5, 6, 7];

export function alleleCode(ch: number): number {
  switch (ch) {
    case 65: case 97: return 1;  // A a
    case 67: case 99: return 2;  // C c
    case 71: case 103: return 3; // G g
    case 84: case 116: return 4; // T t
    case 73: case 105: return 5; // I i
    case 68: case 100: return 6; // D d
    default: return A_OTHER;
  }
}
export const alleleLetter = (code: number): string => LETTERS[code] ?? '?';
export const complementCode = (code: number): number => COMPLEMENT[code] ?? code;
export const codeOfLetter = (s: string): number => (s.length === 1 ? alleleCode(s.charCodeAt(0)) : A_OTHER);

export function makeGenotype(a1: number, a2: number): number {
  if (a1 === A_NONE || a2 === A_NONE) return 0;
  if (a2 === A_HEMI) return a1 | (A_HEMI << 4);
  return a1 <= a2 ? a1 | (a2 << 4) : a2 | (a1 << 4);
}
export const genotypeAlleles = (g: number): [number, number] => [g & 15, g >> 4];
export const isNoCall = (g: number): boolean => g === 0;
export const isHemizygous = (g: number): boolean => g !== 0 && g >> 4 === A_HEMI;
export const isIndelGenotype = (g: number): boolean => {
  const [a, b] = genotypeAlleles(g);
  return a === 5 || a === 6 || b === 5 || b === 6;
};
/** Letters of a stored genotype, e.g. 'AG', 'T' (hemizygous), 'II', '--' (no-call). Diagnostics and tests only. */
export function genotypeString(g: number): string {
  if (g === 0) return '--';
  const [a, b] = genotypeAlleles(g);
  return b === A_HEMI ? alleleLetter(a) : alleleLetter(a) + alleleLetter(b);
}

/** Genotype byte from a 1- or 2-char token as written in raw files ('AG', 'T', 'II', '--', '0', ''). */
export function genotypeFromChars(c1: number, c2: number, len: number): number {
  if (len === 0) return 0;
  if (len === 1) {
    if (c1 === 45 || c1 === 48 || c1 === 46) return 0; // - 0 .
    return makeGenotype(alleleCode(c1), A_HEMI);
  }
  if (len === 2) {
    const noc = (c: number) => c === 45 || c === 48 || c === 46;
    if (noc(c1) || noc(c2)) return 0;
    return makeGenotype(alleleCode(c1), alleleCode(c2));
  }
  return makeGenotype(A_OTHER, A_OTHER); // multi-base: kept as "other" (counted, never matched)
}

/* ------------------------------------------------------------------ rsID keys */

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HASH_FLAG = 0x80000000;

/** Key of an ID given as char codes in a byte buffer: rs<digits> -> the number; anything else -> FNV-1a with the top bit set. */
export function keyFromBytes(b: Uint8Array, start: number, end: number): number {
  if (end - start >= 3 && (b[start] === 114 || b[start] === 82) && (b[start + 1] === 115 || b[start + 1] === 83)) {
    let n = 0;
    let ok = true;
    for (let i = start + 2; i < end; i++) {
      const d = b[i] - 48;
      if (d < 0 || d > 9) { ok = false; break; }
      n = n * 10 + d;
      if (n >= HASH_FLAG) { ok = false; break; }
    }
    if (ok) return n;
  }
  let h = FNV_OFFSET;
  for (let i = start; i < end; i++) {
    const c = b[i];
    h ^= c >= 65 && c <= 90 ? c + 32 : c; // case-insensitive
    h = Math.imul(h, FNV_PRIME);
  }
  return ((h >>> 0) | HASH_FLAG) >>> 0;
}

export function keyFromString(id: string): number {
  const b = new Uint8Array(id.length);
  for (let i = 0; i < id.length; i++) b[i] = id.charCodeAt(i) & 255;
  return keyFromBytes(b, 0, b.length);
}
