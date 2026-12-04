#!/usr/bin/env node
// Merge the curated DNA marker files into one validated bundle.
//
//   node scripts/dna/build-markers.mjs                   build + write src/data/dna/markers.json and docs/dna-markers-report.md
//   node scripts/dna/build-markers.mjs --check           build in memory, validate, fail if committed outputs are stale
//   node scripts/dna/build-markers.mjs --update-targets  (re)generate src/data/dna/targets.json from the source files
//
// Deterministic (no timestamps). No personal data: it only reads the curated marker files.
// Rules: docs/dna-engine.md section 4/4a. Conflict policy: if two VERIFIED entries for one rsID disagree on
// effect allele or direction, the build stops unless scripts/dna/conflict-resolutions.json names that rsID.

import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCES = [
  ['seed', 'docs/dna-markers.seed.json'],
  ['nutrition', 'docs/dna-markers/nutrition.json'],
  ['health-risk', 'docs/dna-markers/health-risk.json'],
  ['fitness-sleep-mind', 'docs/dna-markers/fitness-sleep-mind.json'],
  ['hormones-skin', 'docs/dna-markers/hormones-skin.json'],
];
const OUT_MARKERS = 'src/data/dna/markers.json';
const OUT_TARGETS = 'src/data/dna/targets.json';
const OUT_REPORT = 'docs/dna-markers-report.md';
const RESOLUTIONS = 'scripts/dna/conflict-resolutions.json';

const EVIDENCE_RANK = { preliminary: 0, moderate: 1, strong: 2 };
const TIERS = new Set(['trait', 'health', 'clinical', 'component', 'carrier', 'pharmaco']);
const EFFECT_KINDS = new Set(['risk', 'protective', 'modifier', 'carrier', 'pgx']);
const NUMERIC_OPS = new Set(['add', 'set', 'min', 'max']);
const LIST_OPS = new Set(['prefer', 'avoid', 'flag', 'suggest']);
const ALL_OPS = new Set([...NUMERIC_OPS, ...LIST_OPS]);

// Engine-facing flags added by the build (not present in the curated files).
const GATES = { rs4420638: { showOnlyIfAbsent: ['rs429358'] } };

// Named variables always allowed in `when`; entries add their own `whenVars`.
const GLOBAL_WHEN_VARS = ['copies', 'e4copies', 'e2copies', 'slowCopies', 'aboNonOCopies', 'compoundFvlPt'];

const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ---------------------------------------------------------------- `when` grammar (whitelist, never eval)
//   expr := and ( 'or' and )*
//   and  := not ( 'and' not )*
//   not  := 'not' not | '(' expr ')' | cmp
//   cmp  := IDENT ( '>=' | '<=' | '==' | '!=' | '>' | '<' ) NUMBER
export function parseWhen(src, allowedVars) {
  const toks = [];
  const re = /\s*(>=|<=|==|!=|>|<|\(|\)|-?\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_]*)/y;
  let pos = 0;
  while (pos < src.length) {
    if (/^\s*$/.test(src.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m) throw new Error(`unexpected character at ${pos} in "${src}"`);
    toks.push(m[1]);
    pos = re.lastIndex;
  }
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  function expr() { let n = and(); while (peek() === 'or') { next(); n = { t: 'or', a: n, b: and() }; } return n; }
  function and() { let n = not(); while (peek() === 'and') { next(); n = { t: 'and', a: n, b: not() }; } return n; }
  function not() {
    if (peek() === 'not') { next(); return { t: 'not', a: not() }; }
    if (peek() === '(') { next(); const n = expr(); if (next() !== ')') throw new Error(`missing ")" in "${src}"`); return n; }
    return cmp();
  }
  function cmp() {
    const v = next();
    if (v === undefined || !/^[A-Za-z_]/.test(v) || v === 'and' || v === 'or' || v === 'not') throw new Error(`expected variable, got "${v}" in "${src}"`);
    if (!allowedVars.has(v)) throw new Error(`unknown variable "${v}" in "${src}"`);
    const op = next();
    if (!['>=', '<=', '==', '!=', '>', '<'].includes(op)) throw new Error(`expected comparison after "${v}" in "${src}"`);
    const n = next();
    if (n === undefined || !/^-?\d/.test(n)) throw new Error(`expected number after "${op}" in "${src}"`);
    return { t: 'cmp', v, op, n: Number(n) };
  }
  if (!toks.length) throw new Error('empty expression');
  const ast = expr();
  if (i < toks.length) throw new Error(`trailing token "${toks[i]}" in "${src}"`);
  return ast;
}

export function evalWhen(ast, vars) {
  switch (ast.t) {
    case 'or': return evalWhen(ast.a, vars) || evalWhen(ast.b, vars);
    case 'and': return evalWhen(ast.a, vars) && evalWhen(ast.b, vars);
    case 'not': return !evalWhen(ast.a, vars);
    default: {
      const x = vars[ast.v];
      switch (ast.op) {
        case '>=': return x >= ast.n;
        case '<=': return x <= ast.n;
        case '==': return x === ast.n;
        case '!=': return x !== ast.n;
        case '>': return x > ast.n;
        default: return x < ast.n;
      }
    }
  }
}

// ---------------------------------------------------------------- self-test (runs at every build)
function selfTest() {
  const vars = new Set(GLOBAL_WHEN_VARS);
  const ok = (s, v, want) => {
    const got = evalWhen(parseWhen(s, vars), v);
    if (got !== want) throw new Error(`selfTest: "${s}" gave ${got}, wanted ${want}`);
  };
  ok('copies>=1', { copies: 1 }, true);
  ok('copies==2', { copies: 1 }, false);
  ok('copies==0 or (copies>=2 and not slowCopies>0)', { copies: 2, slowCopies: 0 }, true);
  ok('compoundFvlPt==1', { compoundFvlPt: 1 }, true);
  for (const bad of ['', 'copies', 'copies>=', 'copies >= x', 'foo>=1', 'copies>=1 &&', 'copies>=1; x', 'process.exit()', '(copies>=1', 'copies>=1 copies>=2']) {
    let threw = false;
    try { parseWhen(bad, vars); } catch { threw = true; }
    if (!threw) throw new Error(`selfTest: "${bad}" should not parse`);
  }
}

// ---------------------------------------------------------------- load
function load() {
  const entries = [];
  const metas = {};
  for (const [domain, file] of SOURCES) {
    const d = rd(file);
    metas[domain] = d.meta;
    for (const m of d.markers) entries.push({ ...m, _domain: domain });
  }
  return { metas, entries: removeMedicines(entries) };
}

const isHap = (m) => m.type === 'haplotype' || m.type === 'limitation';
const isVerified = (m) => m.directionVerified === true;
const keyOf = (m) => (m.rsid && !isHap(m) ? m.rsid : m.id);
const dirOf = (m) => (m.effectKind === 'protective' ? 'protective' : m.effectKind === 'risk' ? 'risk' : 'other');
const strip = (m) => { const c = JSON.parse(JSON.stringify(m)); delete c._domain; return c; };

// ---------------------------------------------------------------- merge
/**
 * Medicines / drug-response (pharmacogenomics) are out of scope for WellBee DNA (user, 2026-11-11). The source files keep the research;
 * the BUNDLED data drops: every `pharmaco`-tier marker (except the two kept below), the contraception-and-clots composite, every
 * `meds.flag` effect, and any effect whose value is about a drug, contraception, HRT or anticoagulant. Markers that serve a
 * non-medicine topic keep only that use. The user's stored raw upload is never touched.
 */
const MEDICINE_KEEP_RETIER = { rs2108622: 'trait', rs887829: 'health' }; // vitamin K turnover; Gilbert pattern (bilirubin)
const MEDICINE_DROP_EXTRA = new Set(['OC_clotting_risk', 'rs9923231', 'rs1799971', 'rs35599367']); // contraception/anticoagulant/opioid/estrogen-drug only
const MEDICINE_VALUE_RE = /contracept|warfarin|anticoag|opioid|prescriber|pharmacist|statin|abacavir|oncolog|thiopurine|aminoglycoside|\bppi\b|ssri|hrt\b|estrogen_containing|medicine/;
const TEXT_FIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/dna/medicine-text-fixes.json'), 'utf8')); // user-facing texts without drug mentions (EN; HR sits in markers.hr.json)
function removeMedicines(entries) {
  const out = [];
  for (const m of entries) {
    const keep = Object.prototype.hasOwnProperty.call(MEDICINE_KEEP_RETIER, m.id);
    if (MEDICINE_DROP_EXTRA.has(m.id) || (m.tier === 'pharmaco' && !keep)) continue;
    const c = { ...m };
    if (keep) { c.tier = MEDICINE_KEEP_RETIER[m.id]; if (String(c.category).startsWith('pgx.')) c.category = m.id === 'rs887829' ? 'hormones.estrogenMetabolism' : 'nutrition.vitaminK'; }
    if (c.sources) c.sources = c.sources.filter((x) => !/warfarin|cpic|dosing|drug|pharma|prescri|medic|statin|nsaid/i.test(x.label || ''));
    for (const [key, text] of Object.entries(TEXT_FIX)) {
      const [id, path] = key.split('|');
      if (id !== m.id) continue;
      const keys = path.split('.');
      let o = c;
      for (const k of keys.slice(0, -1)) { o[k] = typeof o[k] === 'object' ? (Array.isArray(o[k]) ? [...o[k]] : { ...o[k] }) : o[k]; o = o[k]; if (!o) break; }
      if (o && keys.at(-1) in o) o[keys.at(-1)] = text;
    }
    c.affects = (m.affects || []).map((a) => ({ ...a, effects: a.effects.filter((e) => e.target !== 'meds.flag' && !(typeof e.value === 'string' && MEDICINE_VALUE_RE.test(e.value))) })).filter((a) => a.effects.length);
    out.push(c);
  }
  return out;
}

function mergeAll(entries, resolutions, errors) {
  const groups = new Map();
  for (const m of entries) {
    const k = keyOf(m);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  const out = [];
  const log = { merged: [], conflicts: [], excluded: [], droppedUnverifiedRules: [] };
  const sortedAlleles = (m) => JSON.stringify([...(m.alleles || [])].sort());
  for (const [k, g] of groups) {
    if (g.length === 1) { out.push({ m: strip(g[0]), domains: [g[0]._domain] }); continue; }
    for (const m of g.slice(1)) {
      if (m.pos37 !== g[0].pos37 || sortedAlleles(m) !== sortedAlleles(g[0]) || m.chr !== g[0].chr) errors.push(`${k}: ${m._domain} and ${g[0]._domain} disagree on chr/pos37/alleles`);
    }
    const verified = g.filter(isVerified);
    const conflicting = verified.length > 1 && verified.some((m) => m.effectAllele !== verified[0].effectAllele
      || (dirOf(m) !== dirOf(verified[0]) && dirOf(m) !== 'other' && dirOf(verified[0]) !== 'other'));
    if (conflicting) {
      const desc = verified.map((m) => `${m._domain}: effectAllele=${m.effectAllele} kind=${m.effectKind}`);
      log.conflicts.push({ key: k, detail: desc });
      const res = resolutions[k];
      if (!res) { errors.push(`CONFLICT ${k}: ${desc.join(' | ')} (decide in ${RESOLUTIONS} or fix the sources)`); continue; }
      if (res.action === 'exclude') { log.excluded.push({ key: k, reason: res.reason }); continue; }
      if (res.action === 'use') {
        const pick = verified.find((m) => m._domain === res.domain);
        if (!pick) { errors.push(`${k}: resolution names unknown domain ${res.domain}`); continue; }
        out.push({ m: strip(pick), domains: [pick._domain] });
        log.excluded.push({ key: k, reason: `resolved: use ${res.domain}. ${res.reason}` });
        continue;
      }
      errors.push(`${k}: unknown resolution action ${res.action}`);
      continue;
    }
    // Verified entries win; unverified twins contribute nothing (their direction is not trusted).
    const pool = verified.length ? verified : g;
    const base = [...pool].sort((a, b) => EVIDENCE_RANK[b.evidence] - EVIDENCE_RANK[a.evidence])[0];
    const merged = strip(base);
    merged.evidence = pool.reduce((e, m) => (EVIDENCE_RANK[m.evidence] > EVIDENCE_RANK[e] ? m.evidence : e), 'preliminary');
    merged.magnitude = Math.max(...pool.map((m) => m.magnitude ?? 0));
    merged.affects = mergeAffects(k, [base, ...pool.filter((m) => m !== base)], errors);
    merged.sources = unionSources(pool.flatMap((m) => m.sources || []));
    const alsoCats = [...new Set(pool.map((m) => m.category).filter((c) => c !== merged.category))];
    if (alsoCats.length) merged.alsoCategories = alsoCats;
    const cav = [...new Set(pool.map((m) => m.caveat).filter(Boolean))];
    if (cav.length > 1) merged.caveat = cav.join(' ');
    if (!merged.popFreq) merged.popFreq = pool.find((m) => m.popFreq)?.popFreq ?? null;
    if (!merged.ldGroup) merged.ldGroup = pool.find((m) => m.ldGroup)?.ldGroup ?? null;
    for (const m of g) if (m.onChip !== g[0].onChip) errors.push(`${k}: onChip differs between domains`);
    const dropped = g.filter((m) => !pool.includes(m));
    if (dropped.length) log.droppedUnverifiedRules.push({ key: k, domains: dropped.map((m) => m._domain) });
    const tierOrder = ['trait', 'component', 'health', 'carrier', 'pharmaco', 'clinical'];
    merged.tier = pool.map((m) => m.tier).sort((a, b) => tierOrder.indexOf(b) - tierOrder.indexOf(a))[0];
    out.push({ m: merged, domains: [...new Set([base._domain, ...g.map((x) => x._domain)])] });
    log.merged.push({ key: k, domains: g.map((m) => m._domain), base: base._domain });
  }
  return { out, log };
}

function unionSources(list) {
  const seen = new Set();
  const res = [];
  for (const s of list) {
    const key = s.url || s.label;
    if (seen.has(key)) continue;
    seen.add(key);
    res.push(s);
  }
  return res;
}

function mergeAffects(k, entries, errors) {
  const byWhen = new Map();
  const numeric = new Map();
  for (const m of entries) {
    for (const a of m.affects || []) {
      if (!byWhen.has(a.when)) byWhen.set(a.when, []);
      const list = byWhen.get(a.when);
      for (const e of a.effects) {
        const key = `${a.when}|${e.target}|${e.op}`;
        if (NUMERIC_OPS.has(e.op)) {
          if (numeric.has(key) && numeric.get(key) !== e.value) { errors.push(`${k}: conflicting ${e.op} values for ${e.target} at "${a.when}" (${numeric.get(key)} vs ${e.value})`); continue; }
          numeric.set(key, e.value);
        }
        if (!list.some((x) => JSON.stringify(x) === JSON.stringify(e))) list.push(e);
      }
    }
  }
  return [...byWhen].map(([when, effects]) => ({ when, effects }));
}

// ---------------------------------------------------------------- validation
function validate(markers, targetsReg, errors) {
  const ids = new Set();
  for (const m of markers) {
    const where = m.id || '(no id)';
    const err = (msg) => errors.push(`${where}: ${msg}`);
    const need = (f, type) => {
      const v = m[f];
      if (v === undefined || v === null || v === '') { err(`missing ${f}`); return false; }
      if (type === 'array' ? !Array.isArray(v) : type && typeof v !== type) { err(`${f} must be ${type}`); return false; }
      return true;
    };
    if (ids.has(m.id)) err('duplicate id');
    ids.add(m.id);
    for (const f of ['id', 'gene', 'category']) need(f, 'string');
    if (!TIERS.has(m.tier)) err(`bad tier ${m.tier}`);
    if (!(m.evidence in EVIDENCE_RANK)) err(`bad evidence ${m.evidence}`);
    if (!Number.isInteger(m.magnitude) || m.magnitude < 0 || m.magnitude > 3) err('magnitude must be integer 0-3');
    need('genotypes', 'object');
    need('affects', 'array');
    if (need('sources', 'array') && !m.sources.length && !m.hidden) err('no sources');
    for (const s of m.sources || []) if (!s.type || !s.label) err('source needs type and label');
    if (m.popFreq) {
      for (const f of ['eur', 'global']) if (m.popFreq[f] != null && !(m.popFreq[f] >= 0 && m.popFreq[f] <= 1)) err(`popFreq.${f} out of range`);
    }
    const vars = new Set([...GLOBAL_WHEN_VARS, ...Object.keys(m.whenVars || {})]);
    if (isHap(m)) {
      need('type', 'string');
      need('rsids', 'array');
      if (m.type === 'haplotype') {
        if (typeof m.onChip === 'boolean') { /* whole-haplotype presence flag */ }
        else if (typeof m.onChip !== 'object' || m.onChip === null) err('haplotype onChip must be a boolean or an object {rsid: bool}');
        else for (const r of m.rsids || []) if (typeof m.onChip[r] !== 'boolean') err(`onChip missing rsid ${r}`);
        if (m.callable !== undefined && typeof m.callable !== 'boolean') err('callable must be boolean');
      }
    } else {
      for (const f of ['rsid', 'variant', 'chr', 'effectAllele', 'otherAllele']) need(f, 'string');
      if (m.pos37 === null && m.onChip === false) { /* indel notation, not probed on the chip */ } else need('pos37', 'number');
      need('alleles', 'array');
      if (!EFFECT_KINDS.has(m.effectKind)) err(`bad effectKind ${m.effectKind}`);
      if (typeof m.onChip !== 'boolean') err('onChip must be boolean');
      if (typeof m.directionVerified !== 'boolean') err('directionVerified must be boolean');
      if (m.rsid && m.id !== m.rsid) err('id must equal rsid for SNP entries');
      if (Array.isArray(m.alleles)) {
        if (m.alleles.length !== 2 || new Set(m.alleles).size !== 2) err('alleles must be 2 distinct values');
        if (!m.alleles.includes(m.effectAllele) || !m.alleles.includes(m.otherAllele) || m.effectAllele === m.otherAllele) err('effectAllele/otherAllele inconsistent with alleles');
        const single = m.alleles.every((a) => a.length === 1);
        const pal = single && ['AT', 'CG'].includes([...m.alleles].sort().join(''));
        if (typeof m.palindromic === 'boolean' && m.palindromic !== pal) err('palindromic flag inconsistent with alleles');
        const seen = new Set();
        for (const [key, g] of Object.entries(m.genotypes || {})) {
          const parts = single ? [...key] : key.split('/');
          if (single && parts.length === 1 && m.alleles.includes(key)) { // haploid call (X/MT): one allele
            if (![0, 1, 2].includes(g.copies)) err(`genotype ${key}: copies out of range`);
            continue;
          }
          if (parts.length !== 2 || !parts.every((p) => m.alleles.includes(p))) { err(`genotype key "${key}" not made of alleles ${m.alleles}`); continue; }
          const copies = parts.filter((p) => p === m.effectAllele).length;
          if (g.copies !== copies) err(`genotype ${key}: copies=${g.copies} but ${copies} effect alleles`);
          if (!g.label || !g.interpretation) err(`genotype ${key}: label/interpretation required`);
          seen.add([...parts].sort().join('/'));
        }
        if (seen.size !== 3) err(`expected 3 distinct genotype keys (got ${seen.size})`);
      }
    }
    for (const a of m.affects || []) {
      try { parseWhen(a.when, vars); } catch (e) { err(`when: ${e.message}`); }
      if (!Array.isArray(a.effects) || !a.effects.length) err(`affects "${a.when}" has no effects`);
      for (const e of a.effects || []) {
        if (!ALL_OPS.has(e.op)) { err(`bad op ${e.op}`); continue; }
        const t = targetsReg[e.target];
        if (!t) { err(`target "${e.target}" not in targets.json`); continue; }
        if (LIST_OPS.has(e.op)) {
          if (t.type !== 'list') err(`target ${e.target} is ${t.type}, got list op ${e.op}`);
          if (typeof e.value !== 'string') err(`${e.op} ${e.target} needs a string value`);
        } else if (t.type === 'number') {
          if (typeof e.value !== 'number') err(`${e.op} ${e.target} needs a number`);
        } else if (typeof e.value !== 'string') err(`${e.op} ${e.target} needs a string value`);
      }
    }
  }
}

// ---------------------------------------------------------------- targets
function unitFor(name) {
  const last = name.split('.').pop();
  const map = [
    [/^spfMin$/, 'SPF'], [/^vitAMcgRae$/, 'mcg RAE'], [/^folateDfeMcg$/, 'mcg DFE'], [/Mcg$/, 'mcg'], [/Mg(Max)?$/, 'mg'], [/Iu$/, 'IU'],
    [/Pct(Max)?$/, '% of energy'], [/Ml$/, 'ml'], [/G(Max)?$/, 'g'], [/HoursBeforeBed$/, 'hours before bed'],
    [/Min$/, 'minutes'], [/Days$/, 'days'], [/^spfMin$/, 'SPF'], [/PerWeekMax$/, 'drinks per week'],
  ];
  for (const [re, u] of map) if (re.test(last)) return u;
  return null;
}

function collectTargets(entries) {
  const t = {};
  for (const m of entries) {
    for (const a of m.affects || []) {
      for (const e of a.effects || []) {
        const cur = t[e.target] || (t[e.target] = { numeric: 0, list: 0, string: 0, ops: new Set() });
        cur.ops.add(e.op);
        if (typeof e.value === 'number') cur.numeric++;
        else if (LIST_OPS.has(e.op)) cur.list++;
        else cur.string++;
      }
    }
  }
  const reg = {};
  for (const name of Object.keys(t).sort()) {
    const c = t[name];
    const type = c.numeric ? 'number' : c.list ? 'list' : 'string';
    reg[name] = { type, unit: type === 'number' ? unitFor(name) : null, ops: [...c.ops].sort() };
  }
  return reg;
}

// ---------------------------------------------------------------- engine-facing flags
function addFlags(items, errors) {
  const byId = new Map(items.map((x) => [x.m.id, x.m]));
  for (const [id, gate] of Object.entries(GATES)) {
    if (!byId.has(id)) errors.push(`gate target ${id} not in database`);
    else Object.assign(byId.get(id), gate);
  }
  const hiddenReasons = {};
  const majority = [];
  for (const { m } of items) {
    const reasons = [];
    if (m.status === 'unverified') reasons.push('status:unverified');
    if (m.notCallable === true) reasons.push('notCallable');
    if (m.type === 'limitation') reasons.push('limitation');
    if (!isHap(m) && m.directionVerified === false && m.status !== 'unverified') reasons.push('directionNotVerified');
    if (reasons.length) { m.hidden = true; hiddenReasons[m.id] = reasons; }
    const eur = m.popFreq?.eur;
    if (!isHap(m) && typeof eur === 'number' && eur > 0.5 && !m.hidden) {
      const fires = (m.affects || []).some((a) => {
        try { return evalWhen(parseWhen(a.when, new Set(['copies'])), { copies: 1 }); } catch { return false; }
      });
      if (fires) { m.majorityEffect = true; majority.push(m.id); if (!m.majorityReview) errors.push(`${m.id}: majorityEffect rule without a majorityReview decision`); }
    }
  }
  return { hiddenReasons, majority };
}

// ---------------------------------------------------------------- build
function build({ updateTargets = false } = {}) {
  selfTest();
  const errors = [];
  const { metas, entries } = load();
  const resolutions = fs.existsSync(path.join(ROOT, RESOLUTIONS)) ? rd(RESOLUTIONS) : {};

  const collected = collectTargets(entries);
  let targetsReg = collected;
  if (!updateTargets) {
    if (fs.existsSync(path.join(ROOT, OUT_TARGETS))) targetsReg = rd(OUT_TARGETS).targets;
    else errors.push(`${OUT_TARGETS} missing: run with --update-targets`);
  }

  const { out, log } = mergeAll(entries, resolutions, errors);
  const flags = addFlags(out, errors);
  const markers = out.map(({ m, domains }) => {
    m.domain = domains[0];
    if (domains.length > 1) m.domains = domains;
    return m;
  });
  validate(markers, targetsReg, errors);

  const base = metas.seed;
  const meta = {
    version: `1.1.${createHash('sha256').update(JSON.stringify(markers)).digest('hex').slice(0, 10)}`, // content hash: any marker change changes it, so cached profiles are rebuilt
    build: 'GRCh37',
    generatedBy: 'scripts/dna/build-markers.mjs',
    sourceFiles: SOURCES.map(([, f]) => f),
    coordinatesNote: base.coordinatesNote,
    evidenceLevels: base.evidenceLevels,
    tiers: {
      ...base.tiers,
      carrier: 'Carrier status for recessive conditions; not a diagnosis, confirm clinically',
      
    },
    licences: base.licences,
    ruleOps: base.ruleOps,
    ruleBasis: base.ruleBasis,
    whenVariables: GLOBAL_WHEN_VARS,
    disclaimer: base.disclaimer || 'Educational, not diagnostic.',
    flags: {
      hidden: 'Never shown to the user: unverified direction, not callable from a SNP array, or limitation entry',
      showOnlyIfAbsent: 'Show this marker only when all listed rsIDs are absent from the chip (proxy marker)',
      majorityEffect: 'Review flag: effect-allele EUR frequency > 0.5 and a rule fires at copies>=1',
    },
    counts: { total: markers.length, usable: markers.filter((m) => !m.hidden).length, hidden: markers.filter((m) => m.hidden).length },
  };
  return { meta, markers, targetsReg, errors, log, flags, entries };
}

// ---------------------------------------------------------------- report (counts only, no genotypes)
function breakdown(markers, f) {
  const keys = [...new Set(markers.map(f))].sort();
  return keys.map((k) => [k, markers.filter((m) => f(m) === k).length, markers.filter((m) => f(m) === k && !m.hidden).length])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
const table = (rows, head) => `| ${head} | total | usable |\n|---|---|---|\n${rows.map(([k, t, u]) => `| ${k} | ${t} | ${u} |`).join('\n')}\n`;

function chipPresent(m) {
  if (m.type === 'haplotype') return typeof m.onChip === 'boolean' ? m.onChip : Object.values(m.onChip).every(Boolean);
  if (m.type === 'limitation') return false;
  return m.onChip === true;
}

function report(r) {
  const { markers, log, flags, entries } = r;
  const usable = markers.filter((m) => !m.hidden);
  const onChip = markers.filter(chipPresent);
  const onChipUsable = usable.filter(chipPresent);
  const L = [];
  L.push('# DNA marker database report', '');
  L.push('Generated by `npm run dna:markers` (`scripts/dna/build-markers.mjs`). Counts only; no personal genotypes. Do not edit by hand.', '');
  L.push('## Totals', '');
  L.push(`- Source entries: ${entries.length} (${SOURCES.map(([d]) => `${d} ${entries.filter((e) => e._domain === d).length}`).join(', ')})`);
  L.push(`- Duplicate rsIDs merged: ${log.merged.length}; conflicts: ${log.conflicts.length}`);
  L.push(`- **Total markers in bundle: ${markers.length}**`);
  L.push(`- **Usable (not hidden): ${usable.length}**; hidden: ${markers.length - usable.length}`);
  L.push(`- On her chip (\`onChip\` fields only; a haplotype counts when every rsID is on chip): ${onChip.length} total, **${onChipUsable.length} usable**`);
  L.push(`- Rule blocks (\`when\`) on usable markers: ${usable.reduce((n, m) => n + m.affects.length, 0)}; targets in registry: ${Object.keys(r.targetsReg).length}`, '');
  L.push('## By domain (primary source file)', '', table(breakdown(markers, (m) => m.domain), 'domain'));
  L.push('## By top-level category', '', table(breakdown(markers, (m) => m.category.split('.')[0]), 'category'));
  L.push('## By category (full)', '', table(breakdown(markers, (m) => m.category), 'category'));
  L.push('## By tier', '', table(breakdown(markers, (m) => m.tier), 'tier'));
  L.push('## By evidence', '', table(breakdown(markers, (m) => m.evidence), 'evidence'));
  L.push('## On chip by domain (usable only)', '', '| domain | usable | usable and on chip |', '|---|---|---|');
  for (const [d, , u] of breakdown(markers, (m) => m.domain)) L.push(`| ${d} | ${u} | ${onChipUsable.filter((m) => m.domain === d).length} |`);
  L.push('');
  L.push('## Hidden entries', '');
  L.push('Hidden = never shown ("never guess, never show guesswork"): `status:"unverified"`, `notCallable`, `limitation`.', '');
  L.push('| id | gene | domain | reason |', '|---|---|---|---|');
  for (const m of markers.filter((x) => x.hidden)) L.push(`| ${m.id} | ${m.gene} | ${m.domain} | ${flags.hiddenReasons[m.id].join(', ')} |`);
  L.push('');
  L.push('## Duplicates and conflicts', '');
  L.push(`Merged duplicates (${log.merged.length}): ${log.merged.map((x) => `${x.key} [${x.domains.join('+')}]`).join(', ') || 'none'}`, '');
  if (log.droppedUnverifiedRules.length) L.push(`Unverified twins whose rules were NOT merged (verified twin used): ${log.droppedUnverifiedRules.map((x) => `${x.key} (${x.domains.join(', ')})`).join(', ')}`, '');
  L.push(`Conflicts (both entries verified, different effect allele or direction): ${log.conflicts.length}`, '');
  for (const c of log.conflicts) L.push(`- ${c.key}: ${c.detail.join(' | ')}`);
  for (const x of log.excluded) L.push(`  - handled: ${x.key}: ${x.reason}`);
  L.push('');
  L.push('## majorityEffect review flag', '');
  L.push('Effect-allele EUR frequency above 0.5 and a rule fires at `copies>=1`. Rules still firing at copies>=1 must carry a `majorityReview` decision (a: re-keyed to minority genotype, b: note-only, c: kept with justification). Markers re-keyed away from copies>=1 no longer appear here.', '');
  for (const id of flags.majority) { const m = markers.find((x) => x.id === id); L.push(`- ${id} (${m.gene}, EUR ${m.popFreq.eur}): ${m.majorityReview || 'NOT REVIEWED'}`); }
  if (!flags.majority.length) L.push('- none');
  L.push('');
  L.push('## Gates', '');
  for (const [id, g] of Object.entries(GATES)) L.push(`- ${id}: showOnlyIfAbsent ${JSON.stringify(g.showOnlyIfAbsent)}`);
  L.push('');
  L.push('## Key markers absent from her chip (`onChip` false, usable, magnitude 3 or clinical tier)', '');
  for (const m of usable.filter((x) => !isHap(x) && x.onChip === false && (x.magnitude >= 3 || x.tier === 'clinical'))) L.push(`- ${m.id} (${m.gene}, ${m.tier}, ${m.evidence})`);
  L.push('', 'Haplotype/composite entries and their rsIDs missing from the chip:', '');
  for (const m of markers.filter((x) => x.type === 'haplotype')) {
    const miss = typeof m.onChip === 'boolean' ? (m.onChip ? [] : m.rsids) : Object.entries(m.onChip).filter(([, v]) => !v).map(([k]) => k);
    L.push(`- ${m.id}: ${miss.length ? `missing ${miss.join(', ')}` : 'all rsIDs on chip'}; callable ${m.callable === undefined ? 'n/a' : m.callable}`);
  }
  L.push('');
  L.push('## Remaining gaps', '');
  const noPop = usable.filter((m) => !m.popFreq || m.popFreq.eur == null);
  L.push(`- Usable markers without a European frequency (\`popFreq.eur\` null/absent): ${noPop.length}${noPop.length ? ` (${noPop.map((m) => m.id).join(', ')})` : ''}`);
  const cats = breakdown(markers, (m) => m.category);
  const single = cats.filter(([, , u]) => u === 1).map(([k]) => k);
  const none = cats.filter(([, , u]) => u === 0).map(([k]) => k);
  L.push(`- Categories with a single usable marker: ${single.length ? single.join(', ') : 'none'}`);
  L.push(`- Categories with no usable marker: ${none.length ? none.join(', ') : 'none'}`);
  L.push(`- Usable markers with no rules (display only): ${usable.filter((m) => !m.affects.length).length}`);
  L.push(`- Usable markers not on her chip (will show "not tested"): ${usable.length - onChipUsable.length}`);
  L.push(`- Hidden for unverified direction (need a curation pass): ${markers.filter((m) => flags.hiddenReasons[m.id]?.includes('status:unverified')).length}`);
  L.push('');
  return L.join('\n');
}

// ---------------------------------------------------------------- main
const json = (o) => JSON.stringify(o, null, 2) + '\n';

function main() {
  const args = new Set(process.argv.slice(2));
  const updateTargets = args.has('--update-targets');
  const r = build({ updateTargets });
  if (r.errors.length) {
    console.error(`DNA marker build FAILED with ${r.errors.length} error(s):`);
    for (const e of r.errors) console.error('  - ' + e);
    process.exit(1);
  }
  const targetsOut = json({
    note: 'Target registry for rule effects. Generated by `build-markers.mjs --update-targets` from the curated marker files; the build validates every rule target against it.',
    targets: r.targetsReg,
  });
  const markersOut = json({ meta: r.meta, markers: r.markers });
  const reportOut = report(r);
  const outputs = [[OUT_MARKERS, markersOut], [OUT_REPORT, reportOut]];
  if (updateTargets) outputs.push([OUT_TARGETS, targetsOut]);

  if (args.has('--check')) {
    const stale = outputs.filter(([p, c]) => !fs.existsSync(path.join(ROOT, p)) || fs.readFileSync(path.join(ROOT, p), 'utf8') !== c).map(([p]) => p);
    if (stale.length) { console.error(`DNA marker check FAILED: stale outputs: ${stale.join(', ')}. Run npm run dna:markers`); process.exit(1); }
    console.log(`DNA marker check OK: ${r.meta.counts.total} markers (${r.meta.counts.usable} usable), outputs up to date.`);
    return;
  }
  for (const [p, c] of outputs) {
    fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, p), c);
  }
  // post-write check: re-read the bundle and re-validate it
  const errs = [];
  validate(rd(OUT_MARKERS).markers, rd(OUT_TARGETS).targets, errs);
  if (errs.length) { console.error('Post-write validation failed:\n' + errs.join('\n')); process.exit(1); }
  console.log(`DNA markers built: ${r.meta.counts.total} total, ${r.meta.counts.usable} usable, ${r.meta.counts.hidden} hidden; ${r.log.merged.length} duplicates merged, ${r.log.conflicts.length} conflicts; ${Object.keys(r.targetsReg).length} targets.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
