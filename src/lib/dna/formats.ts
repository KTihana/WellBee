import { gunzipSync, unzipSync } from 'fflate';
import { A_HEMI, A_OTHER, alleleCode, genotypeFromChars, keyFromBytes, makeGenotype } from './alleles.ts';
import { FORMAT_IDS, GenotypeBuilder } from './packed.ts';
import { DnaParseError } from './types.ts';
import type { BuildId, FormatId, ParseSummary } from './types.ts';

/**
 * Raw DNA file -> packed genotypes. Formats: MyHeritage, 23andMe, AncestryDNA, FamilyTreeDNA, LivingDNA, VCF,
 * plus .zip and .gz wrappers. The format is detected by sniffing the content (never the file name).
 * Works on the bytes directly (no whole-file string, no regex per line), so 600k lines parse in well under a second.
 */

export interface DetectedFormat {
  format: FormatId;
  chip?: string;
  build: BuildId;
  /** every supported format reports the forward (+) strand; see docs/dna-engine.md section 3 */
  forwardStrand: boolean;
}

const MAX_BYTES = 1 << 30; // 1 GiB safety cap after decompression

/* ------------------------------------------------------------------ archives */

export function unwrapArchive(input: Uint8Array): Uint8Array {
  let bytes = input;
  for (let depth = 0; depth < 2; depth++) {
    if (bytes.length > 3 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
      try { bytes = gunzipSync(bytes); } catch { throw new DnaParseError('archive', 'The gzip file could not be read.'); }
      continue;
    }
    if (bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      if (depth > 0) throw new DnaParseError('archive', 'Nested archives are not supported.');
      const ok = (n: string) => !n.startsWith('__MACOSX/') && !n.endsWith('/') && /\.(csv|txt|tsv|vcf)$/i.test(n);
      let best: { name: string; size: number } | null = null;
      try {
        unzipSync(bytes, { filter: (f) => { if (ok(f.name) && (!best || f.originalSize > best.size)) best = { name: f.name, size: f.originalSize }; return false; } });
      } catch { throw new DnaParseError('archive', 'The zip file could not be read.'); }
      const pick = best as { name: string; size: number } | null;
      if (!pick) throw new DnaParseError('archive', 'No .csv, .txt, .tsv or .vcf file found inside the zip.');
      if (pick.size > MAX_BYTES) throw new DnaParseError('too-large', 'The file inside the zip is too large.');
      const files = unzipSync(bytes, { filter: (f) => f.name === pick.name });
      bytes = files[pick.name];
      continue;
    }
    break;
  }
  return bytes;
}

/* ------------------------------------------------------------------ detection */

const latin1 = (b: Uint8Array, from: number, to: number): string => {
  let s = '';
  for (let i = from; i < to; i += 0x4000) s += String.fromCharCode(...b.subarray(i, Math.min(i + 0x4000, to)));
  return s;
};

function buildFromHead(head: string): BuildId {
  const ref = /##reference=([^\r\n]+)/i.exec(head)?.[1] ?? '';
  const hay = `${ref}\n${head.slice(0, 4000)}`;
  if (/(grch|build\s*|hg|b)\s*-?38\b/i.test(hay) || /hg38/i.test(hay)) return 'GRCh38';
  if (/(grch|build\s*|hg|b)\s*-?37\b/i.test(hay) || /hg19/i.test(hay)) return 'GRCh37';
  if (/assembly=b?37|GRCh37|NCBI37/i.test(head)) return 'GRCh37';
  if (/assembly=b?38|GRCh38/i.test(head)) return 'GRCh38';
  return 'unknown';
}

export function detectFormat(bytes: Uint8Array): DetectedFormat {
  const head = latin1(bytes, 0, Math.min(bytes.length, 65536));
  const build = buildFromHead(head);
  const chip = /^##chip=(.+?)\s*$/im.exec(head)?.[1];
  const mk = (format: FormatId, extra: Partial<DetectedFormat> = {}): DetectedFormat => ({ format, build, chip, forwardStrand: true, ...extra });
  if (/^##fileformat=VCF/im.test(head)) return mk('vcf');
  if (/^##fileformat=MyHeritage/im.test(head) || /MyHeritage DNA raw data/i.test(head)) return mk('myheritage');
  if (/AncestryDNA/i.test(head)) return mk('ancestry', { build: build === 'unknown' ? 'GRCh37' : build });
  if (/Living\s*DNA/i.test(head)) return mk('livingdna');
  if (/23andMe/i.test(head)) return mk('23andme');
  // header-row fallbacks
  const rows = head.split(/\r?\n/).map((l) => l.replace(/^#\s*/, '').trim()).filter(Boolean);
  const hdr = rows.find((l) => /^"?rsid"?[\s,;]+"?chromosome"?/i.test(l));
  if (hdr) {
    if (/allele1/i.test(hdr)) return mk('ancestry');
    if (/,/.test(hdr)) return mk('ftdna');
    return mk('23andme');
  }
  throw new DnaParseError('unrecognised', 'This does not look like a raw DNA file (MyHeritage, 23andMe, AncestryDNA, FamilyTreeDNA, LivingDNA or VCF).');
}

/* ------------------------------------------------------------------ parsing */

const TAB = 9; const COMMA = 44; const SPACE = 32; const QUOTE = 34; const CR = 13; const LF = 10; const HASH = 35;

/** [start,end) of the field after trimming quotes and blanks. */
function trim(b: Uint8Array, s: number, e: number, out: number[]): void {
  while (s < e && (b[s] === QUOTE || b[s] === SPACE)) s++;
  while (e > s && (b[e - 1] === QUOTE || b[e - 1] === SPACE || b[e - 1] === CR)) e--;
  out[0] = s; out[1] = e;
}

function isRsidHeader(b: Uint8Array, s: number, e: number): boolean {
  return e - s === 4 && (b[s] | 32) === 114 && (b[s + 1] | 32) === 115 && (b[s + 2] | 32) === 105 && (b[s + 3] | 32) === 100;
}

/**
 * Parse raw bytes (already unzipped or not). Returns the packed blob and a summary (counts only).
 * Throws DnaParseError('unrecognised'|'empty'|'archive'|'too-large').
 */
export function parseRawDna(input: Uint8Array): { packed: Uint8Array<ArrayBuffer>; summary: ParseSummary } {
  const bytes = unwrapArchive(input);
  if (bytes.length === 0) throw new DnaParseError('empty', 'The file is empty.');
  const det = detectFormat(bytes);
  const builder = new GenotypeBuilder();
  const counters = { lines: 0, rows: 0, skipped: 0 };
  if (det.format === 'vcf') parseVcf(bytes, builder, counters); else parseDelimited(bytes, det.format, builder, counters);
  if (builder.n === 0) throw new DnaParseError('unrecognised', 'No genotype rows were found in this file.');
  const packed = builder.build({ build: det.build, forwardStrand: det.forwardStrand, formatId: FORMAT_IDS.indexOf(det.format) });
  // stats() derived from the packed result so summary and blob always agree
  let noCalls = 0; let indels = 0; let hemizygous = 0;
  const n = (packed.length - 16) / 5;
  const gOff = 16 + n * 4;
  for (let i = 0; i < n; i++) {
    const g = packed[gOff + i];
    if (g === 0) { noCalls++; continue; }
    const a = g & 15; const c = g >> 4;
    if (a === 5 || a === 6 || c === 5 || c === 6) indels++;
    if (c === A_HEMI) hemizygous++;
  }
  return {
    packed,
    summary: {
      format: det.format, chip: det.chip, build: det.build, lines: counters.lines, rows: counters.rows, snps: n,
      noCalls, indels, hemizygous, duplicates: builder.duplicates, conflicts: builder.conflicts, skipped: counters.skipped,
    },
  };
}

type Counters = { lines: number; rows: number; skipped: number };

function parseDelimited(b: Uint8Array, format: FormatId, builder: GenotypeBuilder, c: Counters): void {
  const twoCols = format === 'ancestry';
  const len = b.length;
  const f: number[] = [0, 0];
  let delim = 0; // decided on the first data line
  let pos = 0;
  while (pos < len) {
    let eol = b.indexOf(LF, pos);
    if (eol < 0) eol = len;
    const s = pos;
    pos = eol + 1;
    c.lines++;
    let e = eol;
    if (e > s && b[e - 1] === CR) e--;
    if (e === s || b[s] === HASH) continue;
    if (delim === 0) delim = b.subarray(s, e).includes(TAB) ? TAB : b.subarray(s, e).includes(COMMA) ? COMMA : SPACE;
    // field boundaries: up to 5 fields
    let fs = s; let idx = 0;
    let id0 = 0; let id1 = 0; let g0 = 0; let g1 = 0; let h0 = 0; let h1 = 0;
    for (let i = s; i <= e; i++) {
      if (i === e || b[i] === delim) {
        if (idx === 0) { id0 = fs; id1 = i; }
        else if (idx === 3) { g0 = fs; g1 = i; }
        else if (idx === 4) { h0 = fs; h1 = i; }
        idx++;
        fs = i + 1;
        if (idx === 5) break;
      }
    }
    if (idx < 4) { c.skipped++; continue; }
    trim(b, id0, id1, f);
    const i0 = f[0]; const i1 = f[1];
    if (i1 === i0) { c.skipped++; continue; }
    if (isRsidHeader(b, i0, i1)) continue;
    let g: number;
    trim(b, g0, g1, f);
    if (twoCols) {
      const a0 = f[0]; const a1 = f[1];
      trim(b, h0, h1, f);
      const x = a1 > a0 ? b[a0] : 48;
      const y = f[1] > f[0] ? b[f[0]] : 48;
      g = a1 - a0 === 1 && f[1] - f[0] === 1 ? genotypeFromChars(x, y, 2) : 0;
    } else {
      const n = f[1] - f[0];
      g = genotypeFromChars(n > 0 ? b[f[0]] : 0, n > 1 ? b[f[0] + 1] : 0, n);
    }
    c.rows++;
    builder.add(keyFromBytes(b, i0, i1), g);
  }
}

/** First rs id of a (possibly ';'-separated) VCF ID column, or -1. */
function firstRsEnd(b: Uint8Array, s: number, e: number): number {
  for (let i = s; i < e; i++) if (b[i] === 59) return i;
  return e;
}

function parseVcf(b: Uint8Array, builder: GenotypeBuilder, c: Counters): void {
  const len = b.length;
  const cols: number[] = new Array(20);
  let pos = 0;
  const alt: number[] = [];
  while (pos < len) {
    let eol = b.indexOf(LF, pos);
    if (eol < 0) eol = len;
    const s = pos;
    pos = eol + 1;
    c.lines++;
    let e = eol;
    if (e > s && b[e - 1] === CR) e--;
    if (e === s || b[s] === HASH) continue;
    // tab positions of the first 10 columns
    let k = 0; cols[0] = s;
    for (let i = s; i < e && k < 10; i++) if (b[i] === TAB) { cols[++k] = i + 1; }
    if (k < 9) { c.skipped++; continue; } // needs ... FORMAT + one sample
    const colEnd = (j: number) => (j < k ? cols[j + 1] - 1 : e);
    // ID (col 2): must be an rsID
    const idS = cols[2]; const idE = firstRsEnd(b, idS, colEnd(2));
    if (idE - idS < 3 || (b[idS] | 32) !== 114 || (b[idS + 1] | 32) !== 115) { c.skipped++; continue; }
    // REF / ALT single bases
    const refS = cols[3]; const refE = colEnd(3);
    alt.length = 0;
    alt.push(refE - refS === 1 ? alleleCode(b[refS]) : A_OTHER);
    let as = cols[4]; const ae = colEnd(4);
    if (!(ae - as === 1 && b[as] === 46)) {
      for (let i = as; i <= ae; i++) {
        if (i === ae || b[i] === COMMA) { alt.push(i - as === 1 ? alleleCode(b[as]) : A_OTHER); as = i + 1; }
      }
    }
    // GT = index of "GT" in FORMAT
    const fmS = cols[8]; const fmE = colEnd(8);
    let gtIdx = -1; let part = 0; let ps0 = fmS;
    for (let i = fmS; i <= fmE; i++) {
      if (i === fmE || b[i] === 58) {
        if (i - ps0 === 2 && b[ps0] === 71 && b[ps0 + 1] === 84) { gtIdx = part; break; }
        part++; ps0 = i + 1;
      }
    }
    if (gtIdx < 0) { c.skipped++; continue; }
    // sample field -> gtIdx-th ':' part
    const smS = cols[9]; const smE = e;
    let ps = smS; let pi = 0; let gs = -1; let ge = -1;
    for (let i = smS; i <= smE; i++) {
      if (i === smE || b[i] === 58) {
        if (pi === gtIdx) { gs = ps; ge = i; break; }
        pi++; ps = i + 1;
      }
    }
    if (gs < 0) { c.skipped++; continue; }
    // GT: digits separated by / or |, '.' = missing
    let a1 = -2; let a2 = -2; let m = 0;
    for (let i = gs; i <= ge; i++) {
      if (i === ge || b[i] === 47 || b[i] === 124) {
        // field gs..i
        const idxCode = i === gs ? -1 : (b[gs] === 46 ? -1 : parseSmallInt(b, gs, i));
        if (m === 0) a1 = idxCode; else if (m === 1) a2 = idxCode;
        m++;
        gs = i + 1;
      }
    }
    let g = 0;
    if (m === 1) {
      const x = a1 >= 0 && a1 < alt.length ? alt[a1] : 0;
      g = x === 0 ? 0 : makeGenotype(x, A_HEMI);
    } else if (m >= 2) {
      const x = a1 >= 0 && a1 < alt.length ? alt[a1] : 0;
      const y = a2 >= 0 && a2 < alt.length ? alt[a2] : 0;
      g = x === 0 || y === 0 ? 0 : makeGenotype(x, y);
    }
    c.rows++;
    builder.add(keyFromBytes(b, idS, idE), g);
  }
}

function parseSmallInt(b: Uint8Array, s: number, e: number): number {
  let n = 0;
  for (let i = s; i < e; i++) { const d = b[i] - 48; if (d < 0 || d > 9) return -1; n = n * 10 + d; }
  return n;
}
