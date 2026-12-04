import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import targetsJson from '../../data/dna/targets.json';
import { makeGenotype, codeOfLetter, A_HEMI } from './alleles.ts';
import { parseRawDna } from './formats.ts';
import { GenotypeBuilder, PackedGenotypes } from './packed.ts';
import { buildDnaProfile } from './profile.ts';
import { toMyHeritage } from './testFixtures.ts';
import type { Marker, MarkerDb, MarkerRule, ProfileCtx } from './types.ts';
import { GLOBAL_WHEN_VARS, evalWhen, parseWhen } from './when.ts';

const REAL = markersJson as unknown as MarkerDb;
const NOW = '2026-11-08T00:00:00.000Z';
const ctx = (over: Partial<ProfileCtx> = {}): ProfileCtx => ({ pregnancyMode: 'off', sex: 'female', now: NOW, ...over });

/** genotype letters per rsID -> packed blob via the real parser (synthetic MyHeritage file) */
function geno(map: Record<string, string>): PackedGenotypes {
  const rows = Object.entries(map).map(([rsid, gt], i) => ({ rsid, chr: '1', pos: i + 1, gt }));
  return PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed);
}
/** direct packing, for hemizygous / strand-flag cases the text formats cannot express */
function packed(map: Record<string, string>, forwardStrand = true): PackedGenotypes {
  const b = new GenotypeBuilder();
  const keyOf = (r: string) => Number(r.slice(2));
  for (const [r, gt] of Object.entries(map)) {
    b.add(keyOf(r), gt.length === 1 ? makeGenotype(codeOfLetter(gt), A_HEMI) : makeGenotype(codeOfLetter(gt[0]), codeOfLetter(gt[1])));
  }
  return PackedGenotypes.fromBytes(b.build({ build: 'GRCh37', forwardStrand, formatId: 1 }));
}

let n = 0;
function snp(rsid: string, alleles: [string, string], effect: string, rules: MarkerRule[], extra: Partial<Marker> = {}): Marker {
  n++;
  return {
    id: rsid, rsid, gene: `G${n}`, chr: '1', pos37: 1000 + n, alleles, otherAllele: alleles.find((a) => a !== effect), effectAllele: effect,
    category: 'test.cat', tier: 'trait', evidence: 'strong', magnitude: 1, directionVerified: true, affects: rules,
    genotypes: Object.fromEntries([`${alleles[0]}${alleles[0]}`, `${alleles[0]}${alleles[1]}`, `${alleles[1]}${alleles[1]}`].map((k) => [k, { label: k, interpretation: `interp ${k}` }])),
    ...extra,
  };
}
const rule = (when: string, ...effects: MarkerRule['effects']): MarkerRule => ({ when, effects });
const db = (...markers: Marker[]): MarkerDb => ({ meta: { version: 'test-1' }, markers });

describe('when grammar (no eval)', () => {
  const vars = new Set(GLOBAL_WHEN_VARS);
  const ev = (s: string, v: Record<string, number>) => evalWhen(parseWhen(s, vars), v);
  it('evaluates comparisons, and/or/not and parentheses', () => {
    expect(ev('copies>=1', { copies: 1 })).toBe(true);
    expect(ev('copies==2', { copies: 1 })).toBe(false);
    expect(ev('copies!=0 and copies<2', { copies: 1 })).toBe(true);
    expect(ev('copies==0 or (copies>=2 and not slowCopies>0)', { copies: 2, slowCopies: 0 })).toBe(true);
    expect(ev('not (copies>0)', { copies: 0 })).toBe(true);
    expect(parseWhen('activityScore<1.5', new Set(['activityScore']))).toMatchObject({ t: 'cmp', n: 1.5 });
  });
  it('rejects anything outside the grammar', () => {
    for (const bad of ['', 'copies', 'copies>=', 'foo>=1', 'copies>=1 &&', 'copies>=1; x', 'process.exit()', '(copies>=1', 'copies>=1 copies>=2', 'constructor>=1', 'copies>=a', '1>=copies', 'eval("1")'])
      expect(() => parseWhen(bad, vars), bad).toThrow();
  });
  it('a variable without a value is false, never "normal"', () => {
    expect(ev('e4copies==0', { copies: 0 })).toBe(false);
  });
  it('every rule of the bundled marker DB parses', () => {
    for (const m of REAL.markers) {
      const allowed = new Set([...GLOBAL_WHEN_VARS, ...Object.keys(m.whenVars ?? {})]);
      for (const r of m.affects) expect(() => parseWhen(r.when, allowed), `${m.id}: ${r.when}`).not.toThrow();
    }
  });
});

describe('normalisation in the profile (synthetic marker DB)', () => {
  const rules = [rule('copies>=1', { op: 'add', target: 'nutrition.targets.fiberG', value: 3 })];
  const get = (d: MarkerDb, p: PackedGenotypes, over: Partial<ProfileCtx> = {}) => buildDnaProfile(p, d, ctx(over));

  it('plus-strand calls: copies of the effect allele', () => {
    const d = db(snp('rs100', ['A', 'G'], 'G', rules));
    expect(get(d, geno({ rs100: 'AA' })).markers[0]).toMatchObject({ status: 'ok', copies: 0, genotype: 'AA' });
    expect(get(d, geno({ rs100: 'GA' })).markers[0]).toMatchObject({ status: 'ok', copies: 1 });
    expect(get(d, geno({ rs100: 'GG' })).markers[0]).toMatchObject({ copies: 2 });
    expect(get(d, geno({ rs100: 'GG' })).targets['nutrition.targets.fiberG'].add).toBe(3);
    expect(get(d, geno({ rs100: 'AA' })).targets['nutrition.targets.fiberG']).toBeUndefined();
  });
  it('minus-strand call on a non-palindromic SNP is flipped and flagged', () => {
    const p = get(db(snp('rs100', ['A', 'G'], 'G', rules)), geno({ rs100: 'CT' })); // complement of GA
    expect(p.markers[0]).toMatchObject({ status: 'strand-flipped', copies: 1, genotype: 'GA' });
    expect(p.diagnostics.callIssues['strand-flipped']).toBe(1);
    expect(p.targets['nutrition.targets.fiberG'].add).toBe(3);
  });
  it('palindromic SNP: accepted only because the file declares the forward strand; otherwise not called', () => {
    const d = db(snp('rs200', ['C', 'G'], 'G', rules));
    expect(get(d, packed({ rs200: 'GC' }, true)).markers[0]).toMatchObject({ status: 'ok', copies: 1 });
    const off = get(d, packed({ rs200: 'GC' }, false));
    expect(off.markers[0].status).toBe('ambiguous-strand');
    expect(off.markers[0].genotype).toBeUndefined();
    expect(Object.keys(off.targets)).toEqual([]);
  });
  it('alleles that fit neither strand are a mismatch and contribute nothing', () => {
    const p = get(db(snp('rs100', ['A', 'G'], 'G', rules)), geno({ rs100: 'AC' }));
    expect(p.markers[0].status).toBe('allele-mismatch');
    expect(p.contributions).toHaveLength(0);
  });
  it('no-calls are never treated as homozygous reference', () => {
    const p = get(db(snp('rs100', ['A', 'G'], 'G', [rule('copies==0', { op: 'add', target: 'nutrition.targets.fiberG', value: 9 })])), geno({ rs100: '--' }));
    expect(p.markers[0]).toMatchObject({ status: 'nocall' });
    expect(p.markers[0].copies).toBeUndefined();
    expect(p.contributions).toHaveLength(0);
  });
  it('indels: II/DD never match a SNP marker; an I/D marker uses them', () => {
    const d = db(snp('rs100', ['A', 'G'], 'G', rules), snp('rs300', ['D', 'I'], 'D', [rule('copies>=1', { op: 'flag', target: 'alerts.health', value: 'x' })]));
    const p = get(d, geno({ rs100: 'II', rs300: 'DI' }));
    expect(p.markers.find((m) => m.id === 'rs100')?.status).toBe('indel');
    expect(p.markers.find((m) => m.id === 'rs300')).toMatchObject({ status: 'ok', copies: 1 });
    expect(p.lists['alerts.health']).toHaveLength(1);
  });
  it('X chromosome: hemizygous male call, sex mismatches are not called, PAR is diploid', () => {
    const x = snp('rs500', ['C', 'T'], 'T', [rule('copies>=1', { op: 'flag', target: 'alerts.health', value: 'g6pd' })], { chr: 'X', pos37: 153764217 });
    const par = snp('rs501', ['C', 'T'], 'T', [], { chr: 'X', pos37: 1000 });
    expect(get(db(x), packed({ rs500: 'T' }), { sex: 'male' }).markers[0]).toMatchObject({ status: 'ok', copies: 1, genotype: 'T' });
    expect(get(db(x), packed({ rs500: 'T' }), { sex: 'female' }).markers[0].status).toBe('sex-mismatch');
    expect(get(db(x), packed({ rs500: 'CT' }), { sex: 'male' }).markers[0].status).toBe('sex-mismatch');
    expect(get(db(x), packed({ rs500: 'CT' }), { sex: 'female' }).markers[0]).toMatchObject({ status: 'ok', copies: 1 });
    expect(get(db(par), packed({ rs501: 'CT' }), { sex: 'male' }).markers[0].status).toBe('ok');
  });
  it('mitochondrial: single letter ok, heteroplasmy-looking diploid not called', () => {
    const mt = snp('rs600', ['A', 'G'], 'G', [], { chr: 'MT' });
    expect(get(db(mt), packed({ rs600: 'G' })).markers[0]).toMatchObject({ status: 'ok', copies: 1, genotype: 'G' });
    expect(get(db(mt), geno({ rs600: 'GG' })).markers[0]).toMatchObject({ status: 'ok', copies: 1 });
    expect(get(db(mt), geno({ rs600: 'AG' })).markers[0].status).toBe('unreliable');
  });
  it('a single-letter call on an autosome is not trusted', () => {
    expect(get(db(snp('rs100', ['A', 'G'], 'G', rules)), packed({ rs100: 'G' })).markers[0].status).toBe('unreliable');
  });
});

describe('gating and combining (synthetic marker DB)', () => {
  const add = (target: string, value: number) => rule('copies>=1', { op: 'add', target, value });

  it('hidden, unverified, notCallable, limitation and unverified-direction markers never appear anywhere', () => {
    const d = db(
      snp('rs1', ['A', 'G'], 'G', [add('nutrition.targets.fiberG', 1)], { hidden: true }),
      snp('rs2', ['A', 'G'], 'G', [add('nutrition.targets.fiberG', 1)], { status: 'unverified' }),
      snp('rs3', ['A', 'G'], 'G', [add('nutrition.targets.fiberG', 1)], { directionVerified: false }),
      snp('rs4', ['A', 'G'], 'G', [add('nutrition.targets.fiberG', 1)], { notCallable: true }),
      { ...snp('rs5', ['A', 'G'], 'G', []), type: 'limitation' },
      snp('rs6', ['A', 'G'], 'G', [add('nutrition.targets.fiberG', 1)]),
    );
    const p = buildDnaProfile(geno({ rs1: 'GG', rs2: 'GG', rs3: 'GG', rs4: 'GG', rs5: 'GG', rs6: 'GG' }), d, ctx());
    expect(p.markers.map((m) => m.id)).toEqual(['rs6']);
    expect(p.targets['nutrition.targets.fiberG'].add).toBe(1);
    expect(JSON.stringify(p)).not.toMatch(/rs[1-5]"/);
  });

  it('showOnlyIfAbsent: proxy shown only when the proxied rsID is absent from the file', () => {
    const proxy = snp('rs20', ['A', 'G'], 'G', [rule('copies>=1', { op: 'flag', target: 'alerts.health', value: 'proxy' })], { showOnlyIfAbsent: ['rs10'] });
    const main = snp('rs10', ['C', 'T'], 'T', []);
    const d = db(main, proxy);
    const without = buildDnaProfile(geno({ rs20: 'AG' }), d, ctx());
    expect(without.markers.find((m) => m.id === 'rs20')).toMatchObject({ proxy: true, copies: 1 });
    const withMain = buildDnaProfile(geno({ rs20: 'AG', rs10: 'CC' }), d, ctx());
    expect(withMain.markers.find((m) => m.id === 'rs20')).toBeUndefined();
    expect(withMain.lists['alerts.health']).toBeUndefined();
    // present-but-no-call still counts as "on the chip": the proxy stays hidden
    expect(buildDnaProfile(geno({ rs20: 'AG', rs10: '--' }), d, ctx()).markers.find((m) => m.id === 'rs20')).toBeUndefined();
  });

  it('majorityEffect + preliminary evidence is held back; majorityEffect with better evidence is applied but tagged', () => {
    const d = db(
      snp('rs1', ['A', 'G'], 'G', [add('nutrition.targets.cholineMg', 50)], { evidence: 'preliminary', majorityEffect: true }),
      snp('rs2', ['A', 'G'], 'G', [add('nutrition.targets.waterMl', 300)], { evidence: 'moderate', majorityEffect: true }),
    );
    const p = buildDnaProfile(geno({ rs1: 'GG', rs2: 'GG' }), d, ctx());
    expect(p.targets['nutrition.targets.cholineMg']).toBeUndefined();
    expect(p.contributions.find((c) => c.markerId === 'rs1')).toMatchObject({ applied: false, heldReason: 'majority-preliminary' });
    expect(p.targets['nutrition.targets.waterMl'].add).toBe(300);
    expect(p.contributions.find((c) => c.markerId === 'rs2')?.trace.majorityEffect).toBe(true);
    expect(p.diagnostics.held).toBe(1);
  });

  it('LD groups count once per target (largest wins), the rest stay in the trace as supporting', () => {
    const d = db(
      snp('rs1', ['A', 'G'], 'G', [add('nutrition.targets.waterMl', 300)], { ldGroup: 'stone' }),
      snp('rs2', ['A', 'G'], 'G', [add('nutrition.targets.waterMl', 200)], { ldGroup: 'stone' }),
      snp('rs3', ['A', 'G'], 'G', [add('nutrition.targets.waterMl', 100)]),
    );
    const p = buildDnaProfile(geno({ rs1: 'GG', rs2: 'GG', rs3: 'GG' }), d, ctx());
    expect(p.targets['nutrition.targets.waterMl'].add).toBe(400);
    expect(p.contributions.filter((c) => c.heldReason === 'ld-supporting').map((c) => c.markerId)).toEqual(['rs2']);
  });

  it('preliminary numeric nudges are capped at 50% of the non-preliminary delta and never move a target alone', () => {
    const t = 'nutrition.targets.cholineMg';
    const strong = snp('rs1', ['A', 'G'], 'G', [add(t, 100)]);
    const prelim = snp('rs2', ['A', 'G'], 'G', [add(t, 200)], { evidence: 'preliminary' });
    const both = buildDnaProfile(geno({ rs1: 'GG', rs2: 'GG' }), db(strong, prelim), ctx());
    expect(both.targets[t].add).toBeCloseTo(150); // 100 + min(200, 50)
    expect(both.contributions.find((c) => c.markerId === 'rs2')?.appliedValue).toBeCloseTo(50);
    const alone = buildDnaProfile(geno({ rs2: 'GG' }), db(prelim), ctx());
    expect(alone.targets[t]).toBeUndefined();
    expect(alone.contributions[0]).toMatchObject({ applied: false, heldReason: 'preliminary-alone' });
  });

  it('min/max/set combine strictest-wins; conflicting sets are reported, not guessed', () => {
    const d = db(
      snp('rs1', ['A', 'G'], 'G', [rule('copies>=1', { op: 'max', target: 'nutrition.targets.caffeineMgMax', value: 300 }, { op: 'min', target: 'sleep.x', value: 6 }, { op: 'set', target: 'sleep.s', value: 8 })]),
      snp('rs2', ['A', 'G'], 'G', [rule('copies>=1', { op: 'max', target: 'nutrition.targets.caffeineMgMax', value: 200 }, { op: 'min', target: 'sleep.x', value: 8 }, { op: 'set', target: 'sleep.s', value: 9 })]),
    );
    const p = buildDnaProfile(geno({ rs1: 'GG', rs2: 'GG' }), d, ctx());
    expect(p.targets['nutrition.targets.caffeineMgMax'].max).toBe(200);
    expect(p.targets['sleep.x'].min).toBe(8);
    expect(p.targets['sleep.s'].setConflict).toBe(true);
    expect(p.targets['sleep.s'].set).toBeUndefined();
  });

  it('list outputs merge identical entries and keep every trace', () => {
    const r = [rule('copies>=1', { op: 'prefer', target: 'diet.prefer', value: 'legumes' })];
    const p = buildDnaProfile(geno({ rs1: 'GG', rs2: 'AG' }), db(snp('rs1', ['A', 'G'], 'G', r, { evidence: 'moderate' }), snp('rs2', ['A', 'G'], 'G', r)), ctx());
    expect(p.lists['diet.prefer']).toHaveLength(1);
    expect(p.lists['diet.prefer'][0].traces.map((t) => t.markerId).sort()).toEqual(['rs1', 'rs2']);
    expect(p.lists['diet.prefer'][0].evidence).toBe('strong');
  });

  it('pregnancy: DNA cannot raise preformed vitamin A or the caffeine ceiling', () => {
    const d = db(snp('rs1', ['A', 'G'], 'G', [rule('copies>=1',
      { op: 'add', target: 'nutrition.targets.vitAMcgRae', value: 100 },
      { op: 'prefer', target: 'diet.prefer', value: 'preformed_vitamin_a_eggs_dairy' },
      { op: 'max', target: 'nutrition.targets.caffeineMgMax', value: 200 },
      { op: 'add', target: 'nutrition.targets.fiberG', value: 2 })]));
    const off = buildDnaProfile(geno({ rs1: 'GG' }), d, ctx());
    expect(off.targets['nutrition.targets.vitAMcgRae'].add).toBe(100);
    for (const mode of ['trying', 'pregnant'] as const) {
      const p = buildDnaProfile(geno({ rs1: 'GG' }), d, ctx({ pregnancyMode: mode }));
      expect(p.targets['nutrition.targets.vitAMcgRae']).toBeUndefined();
      expect(p.lists['diet.prefer']).toBeUndefined();
      expect(p.targets['nutrition.targets.caffeineMgMax'].max).toBe(200); // tightening is allowed
      expect(p.targets['nutrition.targets.fiberG'].add).toBe(2);
      expect(p.contributions.filter((c) => c.heldReason === 'pregnancy')).toHaveLength(2);
      expect(p.ctx.pregnancyMode).toBe(mode);
    }
  });

  it('every contribution carries a trace back to rsID, genotype, marker and evidence', () => {
    const p = buildDnaProfile(geno({ rs1: 'AG' }), db(snp('rs1', ['A', 'G'], 'G', [add('nutrition.targets.fiberG', 3)], { gene: 'TCF7L2', evidence: 'moderate' })), ctx());
    expect(p.contributions).toHaveLength(1);
    expect(p.contributions[0].trace).toMatchObject({ kind: 'marker', markerId: 'rs1', gene: 'TCF7L2', rsids: ['rs1'], genotype: 'AG', copies: 1, evidence: 'moderate', when: 'copies>=1' });
    expect(p.contributions[0].trace.summary).toContain('rs1');
    expect(p.targets['nutrition.targets.fiberG'].contributions[0]).toBe(p.contributions[0]);
  });

  it('absent markers produce nothing except entries of the not-tested catalogue', () => {
    const p = buildDnaProfile(geno({ rs100: 'GG' }), db(snp('rs100', ['A', 'G'], 'G', []), snp('rs101', ['A', 'G'], 'G', [rule('copies==0', { op: 'add', target: 'nutrition.targets.fiberG', value: 1 })])), ctx());
    expect(p.markers.map((m) => m.id)).toEqual(['rs100']);
    expect(p.contributions).toHaveLength(0);
    expect(JSON.stringify(p)).not.toContain('rs101');
  });
});

describe('composites and the not-tested list (bundled marker DB)', () => {
  const byId = new Map(REAL.markers.map((m) => [m.id, m]));
  const ids = (p: ReturnType<typeof buildDnaProfile>) => p.markers.map((m) => m.id);

  it('APOE with rs429358 missing is "not tested", never "normal"', () => {
    const p = buildDnaProfile(geno({ rs7412: 'CC' }), REAL, ctx()); // rs7412 alone looks like e3/e3 but is not enough
    expect(ids(p)).not.toContain('APOE_haplotype');
    expect(p.contributions.some((c) => c.markerId === 'APOE_haplotype')).toBe(false);
    expect(JSON.stringify(p.markers)).not.toMatch(/e3\/e3/);
    const e = p.notTested.find((x) => x.id === 'apoe');
    expect(e).toMatchObject({ reason: 'partial', missing: ['rs429358'] });
    expect(e?.test).toMatch(/APOE/);
  });
  it('APOE entirely absent: one "absent" entry, nothing else', () => {
    const p = buildDnaProfile(geno({ rs1: 'AA' }), REAL, ctx());
    expect(p.notTested.find((x) => x.id === 'apoe')).toMatchObject({ reason: 'absent', missing: ['rs429358', 'rs7412'] });
  });
  it('APOE with a no-call component is not called either', () => {
    const p = buildDnaProfile(geno({ rs429358: '--', rs7412: 'CC' }), REAL, ctx());
    expect(ids(p)).not.toContain('APOE_haplotype');
    expect(p.notTested.find((x) => x.id === 'apoe')?.reason).toBe('no-call');
  });
  it('APOE fully tested: e3/e4 fires the e4 rules with a trace over both rsIDs', () => {
    const p = buildDnaProfile(geno({ rs429358: 'CT', rs7412: 'CC' }), REAL, ctx());
    expect(p.markers.find((m) => m.id === 'APOE_haplotype')).toMatchObject({ genotype: 'e3/e4', composite: true });
    expect(p.notTested.find((x) => x.id === 'apoe')).toBeUndefined();
    const flag = p.lists['alerts.health'].find((e) => e.value === 'apoe_e4');
    expect(flag?.traces[0]).toMatchObject({ markerId: 'APOE_haplotype', rsids: ['rs429358', 'rs7412'], genotype: 'e3/e4', vars: { e4copies: 1, e2copies: 0 } });
    expect(p.targets['nutrition.targets.satFatGMaxPct'].add).toBe(-1);
  });
  it('APOE e3/e3 and e2/e3 call without e4 rules; impossible combinations are not called', () => {
    const e33 = buildDnaProfile(geno({ rs429358: 'TT', rs7412: 'CC' }), REAL, ctx());
    expect(e33.markers.find((m) => m.id === 'APOE_haplotype')?.genotype).toBe('e3/e3');
    expect(e33.lists['alerts.health']?.some((e) => e.value === 'apoe_e4')).toBeFalsy();
    expect(buildDnaProfile(geno({ rs429358: 'TT', rs7412: 'CT' }), REAL, ctx()).markers.find((m) => m.id === 'APOE_haplotype')?.genotype).toBe('e2/e3');
    expect(ids(buildDnaProfile(geno({ rs429358: 'CC', rs7412: 'TT' }), REAL, ctx()))).not.toContain('APOE_haplotype');
    const amb = buildDnaProfile(geno({ rs429358: 'CT', rs7412: 'CT' }), REAL, ctx()).markers.find((m) => m.id === 'APOE_haplotype');
    expect(amb?.genotype).toBe('e2/e4');
    expect(amb?.caveat).toMatch(/e1\/e3/);
  });
  it('HFE without C282Y: no composite result, listed as not tested with the clinical test', () => {
    const p = buildDnaProfile(geno({ rs1799945: 'CG', rs1800730: 'AA' }), REAL, ctx());
    expect(ids(p)).not.toContain('HFE_genotype');
    expect(p.notTested.find((x) => x.id === 'hfe_c282y')).toMatchObject({ reason: 'absent', test: expect.stringMatching(/Ferritin/i) });
    const full = buildDnaProfile(geno({ rs1800562: 'GA', rs1799945: 'CG', rs1800730: 'AA' }), REAL, ctx());
    expect(full.markers.find((m) => m.id === 'HFE_genotype')?.genotype).toBe('C282Y/H63D');
    expect(full.notTested.find((x) => x.id === 'hfe_c282y')).toBeUndefined();
  });
  it('callable composites with partial components stay silent (NAT2)', () => {
    for (const id of ['NAT2_haplotype']) {
      const rs = byId.get(id)!.rsids!;
      const part = Object.fromEntries(rs.slice(0, -1).map((r) => [r, 'CC'])); // alleles are irrelevant here: one component is missing
      expect(ids(buildDnaProfile(geno(part), REAL, ctx()))).not.toContain(id);
    }
  });
  it('composites with all components: NAT2 variables feed the rules', () => {
    const nat2 = buildDnaProfile(geno({ rs1801280: 'CC', rs1799930: 'GG', rs1799931: 'GG' }), REAL, ctx());
    expect(nat2.markers.find((m) => m.id === 'NAT2_haplotype')?.genotype).toMatch(/^slow/);
  });
  it('the not-tested list names BRCA founders and Factor V Leiden for an empty chip, each with its clinical test', () => {
    const p = buildDnaProfile(geno({ rs1: 'AA' }), REAL, ctx());
    const got = Object.fromEntries(p.notTested.map((e) => [e.id, e.test]));
    for (const id of ['apoe', 'hfe_c282y', 'brca1_founders', 'brca2_6174delt', 'f5_leiden', 'prothrombin']) expect(got[id], id).toBeTruthy();
    expect(got.brca1_founders).toMatch(/BRCA/);
    expect(got.f5_leiden).toMatch(/Factor V Leiden/);
  });

  it('full-chip stress: no hidden marker ever surfaces, outputs use the registered target vocabulary, no polygenic scores', () => {
    // give every marker a call (effect/effect or other/other alternating) including hidden ones
    const map: Record<string, string> = {};
    REAL.markers.forEach((m, i) => {
      if (!m.rsid || m.type === 'haplotype' || !m.alleles || m.alleles.some((a) => a.length !== 1) || !/^rs\d+$/.test(m.rsid)) return;
      const a = i % 2 ? m.effectAllele! : m.otherAllele!;
      map[m.rsid] = a + a;
    });
    for (const r of ['rs429358', 'rs7412', 'rs1800562']) map[r] = r === 'rs7412' ? 'CC' : r === 'rs429358' ? 'TC' : 'GA';
    const p = buildDnaProfile(geno(map), REAL, ctx());
    const hidden = new Set(REAL.markers.filter((m) => m.hidden).map((m) => m.id));
    expect(hidden.size).toBeGreaterThan(50);
    for (const m of p.markers) expect(hidden.has(m.id), m.id).toBe(false);
    for (const c of p.contributions) expect(hidden.has(c.markerId), c.markerId).toBe(false);
    for (const m of REAL.markers.filter((x) => x.hidden && x.rsid)) expect(JSON.stringify(p)).not.toContain(`"${m.rsid}"`);
    const registry = new Set(Object.keys((targetsJson as { targets: Record<string, unknown> }).targets));
    for (const t of [...Object.keys(p.targets), ...Object.keys(p.lists)]) expect(registry.has(t), t).toBe(true);
    expect(JSON.stringify(Object.keys(p))).not.toMatch(/score|polygenic|risk/i);
    expect(p.markers.length).toBeGreaterThan(150);
    expect(p.diagnostics.markersCalled).toBe(p.markers.filter((m) => m.status === 'ok' || m.status === 'strand-flipped').length);
    expect(p.targets['nutrition.targets.vitDIu']).toBeDefined();
  });
});
