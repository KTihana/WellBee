import type { ParsedIngredient } from './types.ts';

/** Words that start a label's ingredient list (EN, HR, FR, DE, ES, IT); removed from the front of the text. */
const HEADER = /^\s*(?:ingredients?|ingr[eé]dients?|sastojci|sadr[zž]aj|zutaten|inhaltsstoffe|ingredientes|ingredienti|inci)\s*[:.\-]?\s*/i;
/** Optional colour lists and notes that follow the real list. */
const TAIL = /(?:\+\s*\/\s*-|may contain|peut contenir|kann enthalten|mo[zž]e sadr[zž]avati|\bCI\s?\d{5}\b[\s\S]*$)/i;

const SMALL = new Set(['and', 'of', 'the', 'in', 'de', 'et']);
/** Letters that stay capitals in an INCI name: PEG-100, Disodium EDTA, Ceramide NP, BHT, Zinc PCA... */
const KEEP = new Set(['peg', 'ppg', 'edta', 'bht', 'bha', 'pha', 'pca', 'np', 'ap', 'eop', 'ng', 'ns', 'as', 'mea', 'dea', 'tea', 'pvp', 'pvm/ma', 'vp', 'dmdm', 'ci', 'sd', 'nag', 'pdrn', 'gf', 'egcg', 'ha', 'uv', 'spf', 'sls', 'sles', 'dna', 'rna', 'sa', 'ii', 'iii', 'vi']);
const word = (w: string): string => w.split(/([-/])/).map((p) => (KEEP.has(p.toLowerCase()) ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())).join('');
/** ALL CAPS and all lower case become Title Case (PEG, EDTA, Ceramide NP... stay capitals); mixed case is left as the label printed it. */
export function tidyCase(s: string): string {
  if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
  return s.split(/(\s+|\(|\))/).map((w, i, all) => (/^[\s()]*$/.test(w) ? w : SMALL.has(w.toLowerCase()) && i > 0 && all[i - 1] !== '(' ? w.toLowerCase() : word(w))).join('');
}

const title = (s: string): string => tidyCase(s.toLowerCase());

const ALIASES: [RegExp, string][] = [
  [/^(?:aqua|water|eau|wasser|agua|água|acqua|voda)(?:\s*[/(,-]\s*(?:aqua|water|eau|wasser|agua|água|acqua|voda))*\)?$/i, 'Aqua (Water)'],
  [/^(?:parfum|fragrance|perfume|aroma|parfüm)(?:\s*[/(]\s*(?:parfum|fragrance|perfume|aroma)\)?)?$/i, 'Parfum (Fragrance)'],
  [/^glicerina$/i, 'Glycerin'],
  [/^fenoxietanol$/i, 'Phenoxyethanol'],
  [/^(?:vitamin e|tocopherol)$/i, 'Tocopherol'],
  [/^(?:vitamin c)$/i, 'Ascorbic Acid'],
  [/^(?:vitamin b3)$/i, 'Niacinamide'],
  [/^(?:vitamin b5)$/i, 'Panthenol'],
  [/^(?:vitamin a)$/i, 'Retinol'],
  [/^(?:shea butter)$/i, 'Butyrospermum Parkii Butter'],
  [/^(?:hyaluronic acid sodium salt|sodium hyaluronat)$/i, 'Sodium Hyaluronate'],
];
export function alias(s: string): string { for (const [re, to] of ALIASES) if (re.test(s)) return to; return s; }

/** OCR confusions inside a word: a digit or bar where a letter belongs. Only used when the result is a known ingredient word. */
const SWAPS: [RegExp, string][] = [[/0/g, 'O'], [/1/g, 'L'], [/1/g, 'I'], [/5/g, 'S'], [/8/g, 'B'], [/\|/g, 'I'], [/rn/g, 'm'], [/vv/g, 'w'], [/6/g, 'G'], [/2/g, 'Z']];

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Split a printed list on commas that separate ingredients: not inside brackets ("Aqua (Water, Eau)") and not inside a locant ("1,2-Hexanediol"). */
export function splitList(text: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth = Math.max(0, depth - 1);
    const locant = c === ',' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '') && /^\d+(,\d+)*-?[a-zA-Z]/.test(text.slice(Math.max(0, i - 3), i).replace(/^.*[^\d,]/, '') + text.slice(i));
    if ((c === ',' || c === ';') && depth === 0 && !locant) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

export type Vocabulary = Set<string>;
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Every ingredient name we know (from the bundled product lists), lowercase: used to repair OCR slips. */
export function buildVocabulary(lists: Iterable<readonly string[]>): Vocabulary {
  const v: Vocabulary = new Set();
  for (const l of lists) for (const i of l) v.add(key(i));
  return v;
}

function repair(name: string, vocab: Vocabulary): string | null {
  const k = key(name);
  if (vocab.has(k)) return null;
  // 1) swap look-alike characters
  if (/[0-9|]|rn|vv/.test(name)) {
    for (const [re, to] of SWAPS) { const t = name.replace(re, to); if (t !== name && vocab.has(key(t))) return title(t); }
    const all = SWAPS.reduce((s, [re, to]) => s.replace(re, to), name);
    if (vocab.has(key(all))) return title(all);
  }
  // 2) one or two letters off a known name (long names only: short ones are too easy to confuse)
  if (k.length >= 7) {
    const max = k.length >= 12 ? 2 : 1;
    let best: string | null = null, bestD = max + 1;
    for (const v of vocab) { const d = editDistance(k, v, max); if (d < bestD) { best = v; bestD = d; if (d === 1) break; } }
    if (best && bestD <= max) return title(best);
  }
  return null;
}

/**
 * Turn pasted or scanned label text into a clean ingredient list: header and colour notes removed, line breaks mended, commas
 * (and the full stops OCR makes of them) split, case and "Aqua/Water" style aliases normalised, look-alike characters fixed
 * when the result is an ingredient we know. Order is kept; duplicates are dropped.
 */
export function parseInciText(raw: string, vocab?: Vocabulary): ParsedIngredient[] {
  let t = raw.replace(/\r/g, '\n').replace(/­/g, '').replace(/-\n(?=[a-z])/g, '').replace(/[ \t]+/g, ' ');
  t = t.replace(HEADER, '');
  const m = t.match(TAIL);
  if (m?.index !== undefined && m.index > 20) t = t.slice(0, m.index);
  // a line break inside a name is a space, one after a comma is just a break
  t = t.replace(/\n+/g, ' ').replace(/\s+/g, ' ');
  // OCR often prints the comma as a full stop or middle dot: a stop followed by a capital that is not part of a number
  t = t.replace(/(?<=[a-z)\]])\.\s+(?=[A-Z])/g, ', ').replace(/[·•|;]/g, ',');
  const seen = new Set<string>();
  const out: ParsedIngredient[] = [];
  for (const piece of t.split(',')) {
    let name = piece.replace(/^[\s.*\-–—:]+|[\s.*\-–—:]+$/g, '').replace(/\s+/g, ' ').replace(/\s*\(\s*/g, ' (').replace(/\s*\)/g, ')');
    if (name.length < 2 || name.length > 80 || /^\d+([.,]\d+)?%?$/.test(name) || !/[a-zA-Z]{2}/.test(name)) continue;
    const before = name;
    let fixed = false;
    name = alias(tidyCase(name));
    if (vocab) { const r = repair(name, vocab); if (r) { name = alias(r); fixed = true; } }
    const k = key(name);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ name, raw: before, fixed });
  }
  return out;
}
