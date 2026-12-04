import { gzipSync, zipSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { genotypeString, keyFromString } from './alleles.ts';
import { detectFormat, parseRawDna } from './formats.ts';
import { PackedGenotypes } from './packed.ts';
import { DnaParseError } from './types.ts';
import { to23andMe, toAncestry, toFtdna, toLivingDna, toMyHeritage, toVcf } from './testFixtures.ts';
import type { Row } from './testFixtures.ts';

const rows: Row[] = [
  { rsid: 'rs1000', chr: '1', pos: 100, gt: 'AG' },
  { rsid: 'rs2000', chr: '2', pos: 200, gt: 'GA' },   // order must not matter
  { rsid: 'rs3000', chr: '3', pos: 300, gt: '--' },   // no-call
  { rsid: 'rs4000', chr: '4', pos: 400, gt: 'II' },   // indel
  { rsid: 'rs5000', chr: '5', pos: 500, gt: 'DD' },
  { rsid: 'rs6000', chr: 'X', pos: 600, gt: 'T' },    // hemizygous
  { rsid: 'rs7000', chr: 'MT', pos: 700, gt: 'C' },
  { rsid: 'i7001348', chr: '1', pos: 800, gt: 'CC' }, // non-rs id (hashed)
];
const g = (p: PackedGenotypes, rsid: string) => { const v = p.get(rsid); return v === undefined ? undefined : genotypeString(v); };

/** Ancestry cannot express hemizygous calls (it writes two alleles), so it gets its own expectations below. */
function check(file: Uint8Array, format: string, opts: { hemi?: boolean } = {}) {
  const { packed, summary } = parseRawDna(file);
  const p = PackedGenotypes.fromBytes(packed);
  expect(summary.format).toBe(format);
  expect(summary.snps).toBe(rows.length);
  expect(summary.noCalls).toBe(1);
  expect(summary.indels).toBe(2);
  expect(summary.hemizygous).toBe(opts.hemi === false ? 0 : 2);
  expect(g(p, 'rs1000')).toBe('AG');
  expect(g(p, 'rs2000')).toBe('AG'); // canonical order
  expect(g(p, 'rs3000')).toBe('--');
  expect(g(p, 'rs4000')).toBe('II');
  expect(g(p, 'rs5000')).toBe('DD');
  expect(g(p, 'rs6000')).toBe(opts.hemi === false ? 'TT' : 'T');
  expect(g(p, 'rs7000')).toBe(opts.hemi === false ? 'CC' : 'C');
  expect(g(p, 'i7001348')).toBe('CC');
  expect(p.get('rs9999')).toBeUndefined(); // absent stays absent (never "normal")
  expect(p.has('rs9999')).toBe(false);
  return summary;
}

describe('parsers (synthetic files)', () => {
  it('MyHeritage CSV (quoted, header, chip, build)', () => {
    const s = check(toMyHeritage(rows), 'myheritage');
    expect(s.chip).toBe('GSA');
    expect(s.build).toBe('GRCh37');
  });
  it('MyHeritage with CRLF line endings', () => { check(toMyHeritage(rows, { crlf: true }), 'myheritage'); });
  it('23andMe TSV', () => { expect(check(to23andMe(rows), '23andme').build).toBe('GRCh37'); });
  it('AncestryDNA two-allele columns, chromosome 23/26, no-call 0', () => {
    expect(check(toAncestry(rows), 'ancestry', { hemi: false }).build).toBe('GRCh37');
  });
  it('FamilyTreeDNA CSV (no ## lines)', () => {
    const { summary } = parseRawDna(toFtdna(rows));
    expect(summary.format).toBe('ftdna');
    expect(summary.snps).toBe(rows.length + 1); // + the marker row "rs0"
  });
  it('LivingDNA TSV', () => { check(toLivingDna(rows), 'livingdna'); });

  it('VCF: GT 0/1, 1|1, ./., haploid, multi-base ALT, IDs without rsID are skipped', () => {
    const vcf = toVcf([
      { rsid: 'rs1', chr: '1', pos: 10, ref: 'A', alt: 'G', gtField: '0/1' },
      { rsid: 'rs2', chr: '1', pos: 20, ref: 'C', alt: 'T', gtField: '1|1' },
      { rsid: 'rs3', chr: '1', pos: 30, ref: 'C', alt: 'T', gtField: './.' },
      { rsid: 'rs4', chr: 'X', pos: 40, ref: 'G', alt: 'A', gtField: '1' },
      { rsid: 'rs5', chr: '1', pos: 50, ref: 'A', alt: 'AT', gtField: '0/1' },
      { rsid: '.', chr: '1', pos: 60, ref: 'A', alt: 'G', gtField: '0/1' },
      { rsid: 'rs7', chr: '1', pos: 70, ref: 'T', alt: '.', gtField: '0/0' },
      { rsid: 'rs8', chr: '1', pos: 80, ref: 'A', alt: 'C,G', gtField: '1/2' },
    ]);
    const { packed, summary } = parseRawDna(vcf);
    const p = PackedGenotypes.fromBytes(packed);
    expect(summary.format).toBe('vcf');
    expect(summary.build).toBe('GRCh37');
    expect(summary.skipped).toBe(1);
    expect(g(p, 'rs1')).toBe('AG');
    expect(g(p, 'rs2')).toBe('TT');
    expect(g(p, 'rs3')).toBe('--');
    expect(g(p, 'rs4')).toBe('A');
    expect(g(p, 'rs5')).toBe('A?'); // multi-base allele: kept as "other", never matched
    expect(g(p, 'rs7')).toBe('TT');
    expect(g(p, 'rs8')).toBe('CG');
  });
  it('VCF build 38 is detected', () => {
    const d = detectFormat(toVcf([{ rsid: 'rs1', chr: '1', pos: 1, ref: 'A', alt: 'G', gtField: '0/1' }], { build: 'GRCh38' }));
    expect(d.build).toBe('GRCh38');
  });

  it('zip and gzip wrappers', () => {
    const raw = toMyHeritage(rows);
    check(gzipSync(raw), 'myheritage');
    check(zipSync({ 'MyHeritage_raw_dna_data.csv': raw, 'readme.md': strToU8('# hi'), '__MACOSX/._x.csv': strToU8('junk') }), 'myheritage');
    check(zipSync({ 'a.txt': strToU8('short'), 'dna/b.csv': raw }), 'myheritage'); // largest matching entry wins
  });
  it('refuses zips without a data file and nested zips', () => {
    expect(() => parseRawDna(zipSync({ 'x.png': strToU8('x') }))).toThrow(DnaParseError);
    expect(() => parseRawDna(zipSync({ 'inner.zip': zipSync({ 'a.csv': toMyHeritage(rows) }) }))).toThrow(DnaParseError);
  });

  it('unknown or empty files give typed errors, not crashes', () => {
    expect(() => parseRawDna(new TextEncoder().encode('hello world\nthis is not dna\n'))).toThrowError(/does not look like a raw DNA/);
    expect(() => parseRawDna(new Uint8Array(0))).toThrow(DnaParseError);
    let code = '';
    try { parseRawDna(new TextEncoder().encode('<html>')); } catch (e) { code = (e as DnaParseError).code; }
    expect(code).toBe('unrecognised');
  });

  it('conflicting duplicates become no-calls; identical duplicates collapse', () => {
    const { packed, summary } = parseRawDna(toMyHeritage([
      { rsid: 'rs1', chr: '1', pos: 1, gt: 'AA' }, { rsid: 'rs1', chr: '1', pos: 1, gt: 'AA' },
      { rsid: 'rs2', chr: '1', pos: 2, gt: 'AA' }, { rsid: 'rs2', chr: '1', pos: 2, gt: 'AG' },
    ]));
    const p = PackedGenotypes.fromBytes(packed);
    expect(summary.duplicates).toBe(2);
    expect(summary.conflicts).toBe(1);
    expect(g(p, 'rs1')).toBe('AA');
    expect(g(p, 'rs2')).toBe('--');
  });
});

describe('packed storage', () => {
  it('is compact (5 bytes per SNP + 16 header), sorted, and survives an unaligned view', () => {
    const { packed } = parseRawDna(toMyHeritage(rows));
    expect(packed.length).toBe(16 + 5 * rows.length);
    const shifted = new Uint8Array(packed.length + 3);
    shifted.set(packed, 3);
    const p = PackedGenotypes.fromBytes(shifted.subarray(3));
    expect(g(p, 'rs1000')).toBe('AG');
    expect([...p.keys]).toEqual([...p.keys].sort((a, b) => a - b));
  });
  it('rejects corrupt blobs', () => {
    const { packed } = parseRawDna(toMyHeritage(rows));
    expect(() => PackedGenotypes.fromBytes(packed.subarray(0, 20))).toThrow();
    expect(() => PackedGenotypes.fromBytes(new Uint8Array(32))).toThrow(/Not a packed/);
  });
  it('rs keys: numeric for rsIDs, hashed (top bit) for other ids, case-insensitive', () => {
    expect(keyFromString('rs429358')).toBe(429358);
    expect(keyFromString('RS429358')).toBe(429358);
    expect(keyFromString('i7001348') >= 0x80000000).toBe(true);
  });
});
