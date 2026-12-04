import { KNOWN_UNITS, PACK_UNITS, gramsFrom, isMass, isVolume } from './units.ts';

/** Best-effort parser for a recipe pasted as text (English or Croatian, metric or US units). Pure: the screens turn names into foods. */

export interface ParsedIngredient {
  name: string;
  /** number in front of the name ("1 1/2", "½", "2-3" = the middle) */
  amount?: number;
  /** a known unit (g, cup, tbsp, can, clove...); absent for plain counts like "2 eggs" */
  unit?: string;
  /** the size in brackets, "(15 oz)" */
  hint?: { amount?: number; unit: string };
}
export interface ParsedRecipe { name: string; servings?: number; ingredients: ParsedIngredient[]; steps: string[] }

const ING_HEAD = /^(ingredients?|sastojci|namirnice)\s*:?$/i;
const STEP_HEAD = /^(steps?|method|directions?|instructions?|preparation|priprema|upute|postupak|na[cč]in pripreme)\s*:?$/i;
const SERVES = /^(?:serves|servings?|makes|yields?|porcij[ae]|za|broj porcija)\s*:?\s*(\d{1,2})\b/i;
const SERVES_AFTER = /^(\d{1,2})\s+(?:servings?|porcij[aeu]?)\b/i;
const LEAD = /^\s*(?:[-*•–·▢□☐]|\d+[.)])\s*/;

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
/** "1 1/2", "1½", "½", "1/4", "2,5", "3". */
export function parseAmount(raw: string): number | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  if (s in FRACTIONS) return FRACTIONS[s];
  let m = /^(\d+)\s*([½¼¾⅓⅔⅛⅜⅝⅞])$/.exec(s); if (m) return Number(m[1]) + FRACTIONS[m[2]!]!;
  m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s); if (m) return Number(m[3]) ? Number(m[1]) + Number(m[2]) / Number(m[3]) : undefined;
  m = /^(\d+)\/(\d+)$/.exec(s); if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : undefined;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const Q = '(?:\\d+\\s+\\d+/\\d+|\\d+\\s*[½¼¾⅓⅔⅛⅜⅝⅞]|\\d+/\\d+|\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞])';
const AMOUNT = `(${Q})(?:\\s*(?:-|–|to|do)\\s*(${Q}))?`;
const LEAD_AMOUNT = new RegExp(`^${AMOUNT}\\s*([a-zA-ZčćšžđČĆŠŽĐ]+)?\\.?\\s*(.*)$`);
const TRAIL = new RegExp(`^(.+?)[\\s,:-]+${AMOUNT}\\s*([a-zA-ZčćšžđČĆŠŽĐ]+)\\.?$`);
const A_CAN = /^(?:a|an|one|jedna|jedan)\s+(?:(\(.*?\))\s+)?(can|cans|tin|tins|jar|jars|package|packages|konzerva|staklenka)\s+(?:of\s+|od\s+)?(.+)$/i;

const middle = (a?: number, b?: number) => (a != null && b != null ? Math.round(((a + b) / 2) * 100) / 100 : a);

/** Pulls "(15 oz)" style sizes out of brackets and drops the rest of the notes ("chopped, to taste"). */
function stripNotes(text: string): { text: string; hint?: ParsedIngredient['hint'] } {
  let hint: ParsedIngredient['hint'];
  let s = text.replace(/\(([^)]*)\)/g, (_all, inner: string) => {
    const m = /(\d+(?:[.,]\d+)?)\s*-?\s*(g|grams?|kg|ml|l|oz|ounces?|lbs?|pounds?)\b/i.exec(inner);
    if (m && !hint) hint = { amount: parseAmount(m[1]!), unit: m[2]!.toLowerCase() };
    return ' ';
  });
  s = s.replace(/,.*$/, '').replace(/\b(optional|to taste|divided|packed|rinsed|drained|no-salt-added|low-sodium|unsalted)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return { text: s, hint };
}

/** "200 g lentils", "1 1/2 cups rolled oats", "½ tsp turmeric", "2-3 cloves garlic", "a can of chickpeas", "1 (15-oz) can black beans", "lentils 200g", "2 eggs", "salt". */
export function parseIngredientLine(line: string): ParsedIngredient | null {
  let s = line.replace(LEAD, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 120) return null;
  s = s.replace(/^(\d+(?:[.,]\d+)?)(g|kg|ml|l|dl|oz|lb)\b/i, '$1 $2');

  const can = A_CAN.exec(s);
  if (can) {
    const { hint } = stripNotes(can[1] ?? '');
    const name = stripNotes(can[3]!).text;
    return name ? { amount: 1, unit: can[2]!.toLowerCase(), name, ...(hint ? { hint } : {}) } : null;
  }

  const { text, hint } = stripNotes(s);
  if (!text) return null;
  const m = LEAD_AMOUNT.exec(text);
  if (m) {
    const amount = middle(parseAmount(m[1]!), m[2] ? parseAmount(m[2]) : undefined);
    const word = m[3]?.toLowerCase();
    const rest = (m[4] ?? '').replace(/^(of|od)\s+/i, '').trim();
    if (word && KNOWN_UNITS.has(word)) {
      const name = rest;
      if (!name) return null;
      return { amount, unit: word, name, ...(hint ? { hint } : {}) };
    }
    const name = [m[3], rest].filter(Boolean).join(' ').trim();
    return name ? { amount, name } : null;
  }
  const t = TRAIL.exec(text);
  if (t && t[4] && KNOWN_UNITS.has(t[4].toLowerCase())) return { name: t[1]!, amount: middle(parseAmount(t[2]!), t[3] ? parseAmount(t[3]) : undefined), unit: t[4].toLowerCase() };
  return { name: text };
}

/** Kept for simple callers: grams for water-like amounts (mass units, ml). Use `gramsFrom` (units.ts) when the food is known. */
export function toGrams(amount: number | undefined, unit: string | undefined): number | null {
  if (!amount || !unit) return null;
  const u = unit.toLowerCase();
  if (!isMass(u) && !isVolume(u)) return null;
  return gramsFrom(amount, u, { name: 'water' });
}
export { gramsFrom, PACK_UNITS };

/**
 * Title = first line; "Ingredients" / "Sastojci" and "Steps" / "Priprema" headings split the text; "For the sauce:" sub-headings are skipped.
 * Without headings, lines that start with an amount are ingredients and the longer sentences are steps.
 */
export function parseRecipeText(text: string): ParsedRecipe {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: ParsedRecipe = { name: '', ingredients: [], steps: [] };
  let mode: 'none' | 'ing' | 'step' = 'none';
  let titled = false;
  for (const raw of lines) {
    const line = raw.replace(/^#+\s*/, '').replace(/\*\*/g, '');
    const sv = SERVES.exec(line) ?? SERVES_AFTER.exec(line);
    if (sv) { out.servings = Number(sv[1]); continue; }
    if (ING_HEAD.test(line)) { mode = 'ing'; continue; }
    if (STEP_HEAD.test(line)) { mode = 'step'; continue; }
    if (!titled && mode === 'none' && !/^\d/.test(line) && line.length <= 70) { out.name = line.replace(/:$/, ''); titled = true; continue; }
    if (mode === 'ing') {
      if (/:$/.test(line) && !/\d/.test(line)) continue; // "For the sauce:"
      const p = parseIngredientLine(line); if (p) out.ingredients.push(p); continue;
    }
    if (mode === 'step') { out.steps.push(line.replace(LEAD, '')); continue; }
    if (/^\s*(?:[-*•▢]\s*)?(\d|[½¼¾⅓⅔]|an?\s+(?:\(.*?\)\s+)?can\b)/i.test(line) && line.length <= 70 && !/^\d+[.)]\s+\p{L}{3,}.*\s.*\s.*\s/u.test(line)) { const p = parseIngredientLine(line); if (p) { out.ingredients.push(p); continue; } }
    if (line.split(' ').length >= 4) out.steps.push(line.replace(LEAD, ''));
    else { const p = parseIngredientLine(line); if (p) out.ingredients.push(p); }
  }
  return out;
}
