/**
 * Dictated food -> items. Whisper returns a sentence ("Two scrambled eggs and a banana."); this splits it into foods
 * ("and", "with", comma, HR "i" / "te" / "a"), reads a leading count ("two" / 2 / HR "dva" / "a" = 1) and a gram amount ("150 g"), and
 * leaves the food words as the search query. Pure; EN and HR. The caller finds the food and pre-fills a row; nothing is logged by itself.
 */
export interface SpokenItem { query: string; /** pieces / count ("two eggs" = 2) */ qty?: number; /** an explicit gram amount ("150 g of yogurt") */ grams?: number }

const NUM: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5, a_: 1,
  jedan: 1, jedna: 1, jedno: 1, dva: 2, dvije: 2, dvije_: 2, tri: 3, četiri: 4, pet: 5, šest: 6, sedam: 7, osam: 8, devet: 9, deset: 10, pola: 0.5,
};
const FILLER = '(?:some|the|malo|nešto)';
const UNIT = '(?:g|grams?|gr|kg|ml|cups?|slices?|pieces?|bowls?|glass(?:es)?|tablespoons?|teaspoons?|tbsp|tsp|grama?|šalic[ae]|kriške?|kriška|komad(?:a)?|zdjel[ae]|čaš[ae]|žlic[ae])';
const GRAM = /^(?:g|grams?|gr|grama?)$/i;
const SPLIT_EN = /\s+(?:and|with|plus|then)\s+|[,;]\s*/i;
const SPLIT_HR = /\s+(?:i|te|pa|a|s)\s+|[,;]\s*/i;

function one(segment: string): SpokenItem | null {
  let t = segment.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/[.!?"“”]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  t = t.replace(/^(?:i\s+)?(?:had|ate|eat|jeo sam|jela sam|pojela sam|pojeo sam|pojela|pojeo)\s+/, '');
  let qty: number | undefined; let grams: number | undefined;
  const m = /^(\d+(?:[.,]\d+)?|[\p{L}]+)\s+/u.exec(t);
  if (m) {
    const n = /^\d/.test(m[1]) ? Number(m[1].replace(',', '.')) : NUM[m[1]];
    if (n !== undefined && Number.isFinite(n)) {
      t = t.slice(m[0].length);
      const u = new RegExp(`^(${UNIT})\\s+(?:of\\s+|od\\s+)?`, 'i').exec(t);
      if (u) { t = t.slice(u[0].length); if (GRAM.test(u[1])) grams = n; else if (/^kg$/i.test(u[1])) grams = n * 1000; /* cups, slices: no piece weight, the default portion is used */ }
      else qty = n;
    }
  }
  t = t.replace(new RegExp(`^(?:(?:an?|of)\\s+)?(?:${FILLER}\\s+)?`), '').trim();
  if (!t) return null;
  return { query: t, ...(qty !== undefined ? { qty } : {}), ...(grams !== undefined ? { grams } : {}) };
}

export function parseSpokenFood(raw: string, lang: 'en' | 'hr' = 'en'): SpokenItem[] {
  const segs = raw.split(lang === 'hr' ? SPLIT_HR : SPLIT_EN);
  const out = segs.map(one).filter((x): x is SpokenItem => !!x);
  // "one" / "two" alone is not a food: keep the word as the query only when nothing else was understood
  return out.length ? out : (raw.trim() ? [{ query: raw.replace(/[.!?]+/g, '').trim().toLowerCase() }] : []);
}

/** The first food of a phrase as a plain search query (the search box). */
export const foodQueryFromSpeech = (raw: string, lang: 'en' | 'hr' = 'en'): string => parseSpokenFood(raw, lang)[0]?.query ?? '';
