import { A_HEMI, genotypeAlleles, keyFromString } from './alleles.ts';
import type { BuildId } from './types.ts';

/**
 * Packed genotype blob ("wb-genotypes-v1"): everything in one Uint8Array, one allocation, fast rsID lookup.
 *
 *   0..3   magic "WBGT"
 *   4      version (1)
 *   5      flags: bit0 = alleles are on the forward (+) strand (true for every supported format)
 *   6      build: 0 unknown, 37, 38
 *   7      source format id (see FORMAT_IDS)
 *   8..11  count N (uint32)
 *   12..15 byte-order probe 0x01020304 (written natively; reading on a different byte order throws)
 *   16..   N x uint32 keys, sorted ascending (rs<number>, or an FNV hash with the top bit set for other ids)
 *   ..     N x uint8 genotype bytes (see alleles.ts), aligned with the keys
 *
 * 5 bytes per SNP (about 3 MB for 600k). Lookup is a binary search over the keys (about 20 probes).
 * The blob holds genotypes only: no positions, names or raw text.
 */

export const PACK_MAGIC = 'WBGT';
export const PACK_VERSION = 1;
export const HEADER_BYTES = 16;
export const FORMAT_IDS = ['unknown', 'myheritage', '23andme', 'ancestry', 'ftdna', 'livingdna', 'vcf'] as const;

export interface PackedMeta { build: BuildId; forwardStrand: boolean; formatId: number; }

/** Growable builder: appends (key, genotype) pairs, then sorts and de-duplicates once. */
export class GenotypeBuilder {
  private buf = new Float64Array(1 << 20);
  n = 0;
  duplicates = 0;
  conflicts = 0;

  add(key: number, genotype: number): void {
    if (this.n === this.buf.length) {
      const bigger = new Float64Array(this.buf.length * 2);
      bigger.set(this.buf);
      this.buf = bigger;
    }
    this.buf[this.n++] = key * 256 + genotype; // key < 2^32, so the sum is exact in a double
  }

  /** Sort by key, drop exact duplicates, turn conflicting duplicates into no-calls (never guess which one is right). */
  build(meta: PackedMeta): Uint8Array<ArrayBuffer> {
    const v = this.buf.subarray(0, this.n);
    v.sort();
    const keys = new Uint32Array(this.n);
    const gts = new Uint8Array(this.n);
    let m = 0;
    for (let i = 0; i < v.length; i++) {
      const key = Math.floor(v[i] / 256);
      const g = v[i] - key * 256;
      if (m > 0 && keys[m - 1] === key) {
        this.duplicates++;
        if (gts[m - 1] !== g) { gts[m - 1] = 0; this.conflicts++; }
        continue;
      }
      keys[m] = key;
      gts[m] = g;
      m++;
    }
    return packArrays(keys.subarray(0, m), gts.subarray(0, m), meta);
  }
}

export function packArrays(keys: Uint32Array, gts: Uint8Array, meta: PackedMeta): Uint8Array<ArrayBuffer> {
  const n = keys.length;
  const out = new Uint8Array(HEADER_BYTES + n * 5);
  out.set([87, 66, 71, 84], 0); // WBGT
  out[4] = PACK_VERSION;
  out[5] = meta.forwardStrand ? 1 : 0;
  out[6] = meta.build === 'GRCh37' ? 37 : meta.build === 'GRCh38' ? 38 : 0;
  out[7] = meta.formatId;
  new Uint32Array(out.buffer, 8, 2).set([n, 0x01020304]);
  new Uint32Array(out.buffer, HEADER_BYTES, n).set(keys);
  out.set(gts, HEADER_BYTES + n * 4);
  return out;
}

export class PackedGenotypes {
  readonly count: number;
  readonly build: BuildId;
  readonly forwardStrand: boolean;
  readonly formatId: number;
  readonly keys: Uint32Array;
  readonly gts: Uint8Array;

  private constructor(keys: Uint32Array, gts: Uint8Array, meta: PackedMeta) {
    this.keys = keys; this.gts = gts; this.count = keys.length;
    this.build = meta.build; this.forwardStrand = meta.forwardStrand; this.formatId = meta.formatId;
  }

  static fromBytes(bytes: Uint8Array): PackedGenotypes {
    if (bytes.length < HEADER_BYTES || bytes[0] !== 87 || bytes[1] !== 66 || bytes[2] !== 71 || bytes[3] !== 84) throw new Error('Not a packed genotype blob');
    if (bytes[4] !== PACK_VERSION) throw new Error(`Unsupported genotype blob version ${bytes[4]}`);
    // typed-array views need an aligned offset: copy only if the caller handed us an odd subarray
    const aligned = bytes.byteOffset % 4 === 0 ? bytes : bytes.slice();
    const head = new Uint32Array(aligned.buffer, aligned.byteOffset + 8, 2);
    if (head[1] !== 0x01020304) throw new Error('Genotype blob byte order mismatch');
    const n = head[0];
    if (aligned.length !== HEADER_BYTES + n * 5) throw new Error('Genotype blob length mismatch');
    const build: BuildId = aligned[6] === 37 ? 'GRCh37' : aligned[6] === 38 ? 'GRCh38' : 'unknown';
    return new PackedGenotypes(
      new Uint32Array(aligned.buffer, aligned.byteOffset + HEADER_BYTES, n),
      new Uint8Array(aligned.buffer, aligned.byteOffset + HEADER_BYTES + n * 4, n),
      { build, forwardStrand: (aligned[5] & 1) === 1, formatId: aligned[7] },
    );
  }

  indexOfKey(key: number): number {
    let lo = 0;
    let hi = this.count - 1;
    const k = this.keys;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const v = k[mid];
      if (v === key) return mid;
      if (v < key) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }

  /** Genotype byte for an rsID, or undefined if the file did not contain it. */
  get(rsid: string): number | undefined {
    const i = this.indexOfKey(keyFromString(rsid));
    return i < 0 ? undefined : this.gts[i];
  }
  has(rsid: string): boolean { return this.indexOfKey(keyFromString(rsid)) >= 0; }

  /** Counts only (never genotypes). */
  stats(): { snps: number; noCalls: number; indels: number; hemizygous: number } {
    let noCalls = 0; let indels = 0; let hemizygous = 0;
    for (let i = 0; i < this.count; i++) {
      const g = this.gts[i];
      if (g === 0) { noCalls++; continue; }
      const [a, b] = genotypeAlleles(g);
      if (a === 5 || a === 6 || b === 5 || b === 6) indels++;
      if (b === A_HEMI) hemizygous++;
    }
    return { snps: this.count, noCalls, indels, hemizygous };
  }
}
