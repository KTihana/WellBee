// Dev-only: turns the raw downloads (scripts/skin/fetch-sources.mjs) into src/data/skin/products.json and src/data/hair/products.json.
// Usage: node scripts/skin/build-catalog.mjs <rawDir>
// Ingredient lists are copied verbatim from the brand's own product page (The Ordinary, CeraVe) or from Open Beauty Facts (ODbL); nothing is invented.
// A curated "name only" product (no ingredients) is kept for a few well known hero products the sources lack; the user scans them.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { guessType } from '../../src/lib/skin/catalog.ts';
import { alias, splitList, tidyCase } from '../../src/lib/products/inci.ts';
import { guessHairType } from '../../src/lib/hair/catalog.ts';

const raw = process.argv[2];
const rd = async (f) => JSON.parse(await readFile(join(raw, f), 'utf8'));
const CAP = 12;

const SKIN_BRANDS = [
  ['the-ordinary', 'The Ordinary'], ['cerave', 'CeraVe'], ['la-roche-posay', 'La Roche-Posay'], ['paula-s-choice', "Paula's Choice"], ['bioderma', 'Bioderma'],
  ['neutrogena', 'Neutrogena'], ['avene', 'Avène'], ['eucerin', 'Eucerin'], ['garnier', 'Garnier'], ['nivea', 'Nivea'], ['vichy', 'Vichy'],
  ['cosrx', 'COSRX'], ['the-inkey-list', 'The INKEY List'], ['kiehl-s', "Kiehl's"], ['clinique', 'Clinique'],
];
const HAIR_BRANDS = [
  ['the-ordinary', 'The Ordinary'], ['cerave', 'CeraVe'], ['olaplex', 'Olaplex'], ['k18', 'K18'], ['redken', 'Redken'], ['kerastase', 'Kérastase'],
  ['l-oreal-paris', "L'Oréal Paris"], ['elvive', 'Elvive'], ['garnier', 'Garnier'], ['pantene', 'Pantene'], ['head-shoulders', 'Head & Shoulders'], ['moroccanoil', 'Moroccanoil'],
  ['dove', 'Dove'], ['schwarzkopf', 'Schwarzkopf'], ['gliss', 'Gliss'], ['batiste', 'Batiste'], ['l-oreal-professionnel', "L'Oréal Professionnel"],
];
const OBF_ALIAS = { garnier: ['garnier', 'garnier-fructis'], 'l-oreal-paris': ['l-oreal-paris'] };

// Hero products the sources lack: name only, ingredients stay empty (the user can scan them).
const NAME_ONLY_SKIN = {
  'paula-s-choice': [['Skin Perfecting 2% BHA Liquid Exfoliant', 'aha'], ['10% Niacinamide Booster', 'niacinamide'], ['Clinical 1% Retinol Treatment', 'retinoid']],
  cosrx: [['Advanced Snail 96 Mucin Power Essence', 'toner'], ['Low pH Good Morning Gel Cleanser', 'cleanser'], ['BHA Blackhead Power Liquid', 'aha'], ['AHA 7 Whitehead Power Liquid', 'aha']],
  'the-inkey-list': [['Niacinamide Serum', 'niacinamide'], ['Hyaluronic Acid Serum', 'other'], ['Retinol Serum', 'retinoid'], ['Salicylic Acid Cleanser', 'cleanser']],
};

const NAME_ONLY_HAIR = {
  k18: [['Leave-In Molecular Repair Hair Mask', 'leaveIn']],
  moroccanoil: [['Moroccanoil Treatment', 'oil'], ['Hydrating Shampoo', 'shampoo'], ['Hydrating Conditioner', 'conditioner']],
  olaplex: [['No. 3 Hair Perfector', 'mask']],
};
const SKIN_NO = /hand|soap|aftershave|after ?sun|\b(main|mains|body|corps|deo|deodorant|shower|douche|shamp\w*|hair|cheveux|lip|l[èe]vres|foot|pied|nail|kids|baby|b[ée]b[ée]|makeup|foundation|mascara|lash|brow|gift|set|bundle|collection|kit)\b/i;
const HAIR_YES = /shamp|šamp|condition|après|apres|cheveux|hair|fructis|ultra doux|elvive|\bmask\b.*(hair)|scalp|dry shampoo|olaplex|k18|leave.?in|oil.*(hair)|serum.*hair|hair.*serum|keratin|curl/i;
const HAIR_NO = /\b(face|facial|visage|body|corps|hand|main|deodorant|deo|lip|shower|douche|soap|sun|spf|skin)\b/i;

const FOREIGN = /(?:[àâçéèêëîïôûùüœäöß]|\b(?:cr[eè]me|nettoyant|soin|visage|lait|huile|masker|reinigung\w*|feuchtigkeits\w*|tages\w*|crema|limpiador|champ[uú]|champoing\w*|shampooing|shampoing|apr[eè]s|baume|mascarilla|aceite|hidratante|gesicht|doux|enfant|peau|pour|aux|und|mit|f[uü]r|r[eé]paration|illuminant|camomille|miel|charbon|pellicul\w*|anticaspa|champ[uú]|mucizevi|saç|g[uü]zel|kopfhaut|roos|droog\w*|tissuemasker|granaatappel|haarmasker)\b)/i;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9à-ž]+/g, '');
const tidy = (s) => s.replace(/&reg;|®|™/g, '').replace(/\s+/g, ' ').trim();
const cap = (s) => (s === s.toUpperCase() && /[A-Z]{3}/.test(s)) || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
const inciOk = (t) => { const parts = t.split('|').map((x) => x.trim()).filter(Boolean); return parts.length >= 5 && parts.every((p) => p.length <= 80); };
const cleanInci = (t) => splitList(tidy(t).replace(/\s*\.$/, '').replace(/^ingredients?\s*:\s*/i, '')).map((x) => alias(tidyCase(x.replace(/\s+/g, ' ')))).join('|');
const obfIngredients = (p) => cleanInci(p.ingredients_text_en || p.ingredients_text || '');
const stripBrand = (name, brand) => { const b = brand.replace(/[-]/g, ' ').toLowerCase(); let n = tidy(name); if (n.toLowerCase().startsWith(b + ' ')) n = n.slice(b.length + 1); return n.trim(); };

function skinTypeOf(name, inci) {
  const t = guessType(name);
  if (t !== 'other') return t;
  const i = inci.toLowerCase();
  if (/\b(retinol|retinal|retinaldehyde|hydroxypinacolone)/.test(i.split(', ').slice(0, 12).join(', '))) return 'retinoid';
  return 'other';
}

const CAT_TYPE = { 'Facial Cleansers': 'cleanser', Moisturizers: 'moisturiser', 'Face Oils': 'oil', 'Toners & Essences': 'toner', Suncare: 'spf' };
const orFromCategory = (t, cat) => (t === 'other' && CAT_TYPE[cat] ? CAT_TYPE[cat] : t);
const out = { skin: [], hair: [] };

// ---- The Ordinary (official pages)
const ord = await rd('ordinary.json');
for (const r of ord) {
  if (!r.name || !r.ingredients || /gift|set|collection|bundle|birthday|card|o\. items|foundation|lash|brow|new releases/i.test(r.category + ' ' + r.name)) continue;
  const inci = cleanInci(r.ingredients);
  if (!inciOk(inci)) continue;
  const isHair = /hair|scalp|shampoo|conditioner/i.test(r.category + ' ' + r.name);
  const name = tidy(r.name);
  if (isHair) out.hair.push({ b: 'the-ordinary', n: name, t: guessHairType(name + ' ' + r.category), e: '', i: inci, s: r.url });
  else if (!/body/i.test(r.category)) out.skin.push({ b: 'the-ordinary', n: name, t: orFromCategory(skinTypeOf(name, inci), r.category), e: '', i: inci, s: r.url });
}
// ---- CeraVe (official pages; missing lists filled from Open Beauty Facts by barcode)
const cvObf = new Map((await rd('obf-cerave.json')).map((p) => [p.code, p]));
for (const r of await rd('cerave.json')) {
  if (!r.name || /baby|ointment|diabetic/i.test(r.category + r.name)) continue;
  let inci = r.ingredients ? cleanInci(r.ingredients) : '';
  let ok = inci && inciOk(inci);
  let src = r.url;
  const alt = cvObf.get(r.ean) ?? cvObf.get('0' + r.ean);
  if (!ok && alt) { const t = obfIngredients(alt); if (inciOk(t)) { inci = t; ok = true; src = `obf:${alt.code}`; } }
  const row = { b: 'cerave', n: tidy(r.name).replace(/\u200b/g, '').trim(), e: r.ean || '', i: ok ? inci : '', s: src };
  if (/scalp|shampoo|hair/i.test(r.name)) out.hair.push({ ...row, t: guessHairType(r.name) });
  else out.skin.push({ ...row, t: skinTypeOf(r.name + (/Cleansers/.test(r.category) ? ' cleanser' : /Moisturizers/.test(r.category) ? ' moisturizer' : ''), row.i) });
}
// ---- Open Beauty Facts for the rest
async function obfRows(tag) { try { return await rd(`obf-${tag}.json`); } catch { return []; } }
for (const [id] of SKIN_BRANDS.filter(([id]) => !['the-ordinary', 'cerave'].includes(id))) {
  const rows = (await Promise.all((OBF_ALIAS[id] ?? [id]).map(obfRows))).flat();
  const seen = new Set();
  const cands = [];
  for (const p of rows) {
    const inci = obfIngredients(p);
    const name = cap(stripBrand(p.product_name || '', id));
    if (name.length < 4 || !inciOk(inci)) continue;
    const isHair = (HAIR_YES.test(name) || /hair|cheveux/.test((p.categories_tags || []).join(' '))) && !HAIR_NO.test(name);
    cands.push({ p, name, inci, isHair, scans: p.unique_scans_n || 0 });
  }
  cands.sort((a, b) => Number(FOREIGN.test(a.name)) - Number(FOREIGN.test(b.name)) || b.scans - a.scans);
  let n = 0;
  for (const c of cands) {
    if (c.isHair || SKIN_NO.test(c.name)) continue;
    const t = skinTypeOf(c.name, c.inci);
    if (t === 'other' && !/serum|sérum|essence|ampoule|treatment|gel|cream|crème|creme|lotion|emulsion|fluide|baume|balm|mask|masque/i.test(c.name)) continue;
    const k = norm(c.name);
    if (seen.has(k)) continue;
    seen.add(k);
    out.skin.push({ b: id, n: c.name, t, e: c.p.code || '', i: c.inci, s: `obf:${c.p.code}` });
    if (++n >= CAP) break;
  }
  for (const [name, t] of NAME_ONLY_SKIN[id] ?? []) if (!seen.has(norm(name))) out.skin.push({ b: id, n: name, t, e: '', i: '', s: '' });
}
for (const [id] of HAIR_BRANDS.filter(([id]) => !['the-ordinary', 'cerave'].includes(id))) {
  const rows = (await Promise.all((OBF_ALIAS[id] ?? [id]).map(obfRows))).flat();
  const seen = new Set();
  const cands = [];
  for (const p of rows) {
    const inci = obfIngredients(p);
    const name = cap(stripBrand(p.product_name || '', id));
    if (name.length < 4 || !inciOk(inci)) continue;
    const brandIsHairOnly = ['olaplex', 'k18', 'redken', 'kerastase', 'elvive', 'pantene', 'head-shoulders', 'moroccanoil', 'gliss', 'batiste', 'schwarzkopf', 'l-oreal-professionnel'].includes(id);
    if (HAIR_NO.test(name) && !/hair|shamp/i.test(name)) continue;
    if (!(HAIR_YES.test(name) || /hair|cheveux/.test((p.categories_tags || []).join(' ')) || brandIsHairOnly)) continue;
    if (/\b(gel douche|shower|body|soap|deo|spray anti)/i.test(name) && !/hair/i.test(name)) continue;
    const KW = /shamp|champ|šamp|condition|apr[èe]s|balsam|baume|mask|masque|mascarilla|\boil\b|huile|aceite|treatment|serum|spray|wax|gel|mousse|leave|smoother|perfector|elixir|lotion|cream|creme/i;
    const t = id === 'batiste' ? 'dry' : /smoother|perfector/i.test(name) ? (/smoother/i.test(name) ? 'leaveIn' : 'mask') : guessHairType(name);
    if (!KW.test(name) && id !== 'batiste' && id !== 'head-shoulders') continue;
    cands.push({ p, name, inci, t, scans: p.unique_scans_n || 0 });
  }
  cands.sort((a, b) => Number(FOREIGN.test(a.name)) - Number(FOREIGN.test(b.name)) || b.scans - a.scans);
  let n = 0;
  for (const c of cands) {
    const k = norm(c.name);
    if (seen.has(k)) continue;
    seen.add(k);
    out.hair.push({ b: id === 'l-oreal-paris' || id === 'elvive' ? (id === 'elvive' ? 'elvive' : id) : id, n: c.name, t: c.t, e: c.p.code || '', i: c.inci, s: `obf:${c.p.code}` });
    if (++n >= CAP) break;
  }
}

for (const [id, list] of Object.entries(NAME_ONLY_HAIR)) for (const [name, t] of list) if (!out.hair.some((x) => x.b === id && norm(x.n) === norm(name))) out.hair.push({ b: id, n: name, t, e: '', i: '', s: '' });
const finish = (list, brands) => {
  const used = new Set(list.map((x) => x.b));
  const order = brands.map(([id]) => id);
  list.sort((a, b) => order.indexOf(a.b) - order.indexOf(b.b));
  return {
    v: 1,
    brands: brands.filter(([id]) => used.has(id)).map(([id, name], i) => ({ id, name })),
    products: list.map((x) => [x.b, x.n, x.t, x.e, x.i, x.s]),
  };
};
await writeFile('src/data/skin/products.json', JSON.stringify(finish(out.skin, SKIN_BRANDS)));
await writeFile('src/data/hair/products.json', JSON.stringify(finish(out.hair, HAIR_BRANDS)));
const count = (l) => { const m = {}; for (const x of l) { m[x.b] ??= [0, 0]; m[x.b][0]++; if (x.i) m[x.b][1]++; } return m; };
console.log('skin', count(out.skin)); console.log('hair', count(out.hair));
