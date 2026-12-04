// Dev-only: downloads the raw sources for the skincare product catalog into a work dir (default: ./.catalog-raw, gitignored by being outside src).
// Usage: node scripts/skin/fetch-sources.mjs <outDir>
// Sources: The Ordinary and CeraVe official product pages; Open Beauty Facts (ODbL) for the other brands. Nothing is invented.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out = process.argv[2] ?? '.catalog-raw';
await mkdir(out, { recursive: true });
const UA = { 'User-Agent': 'Mozilla/5.0 (WellBee catalog build)' };
const get = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.text(); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&bull;/g, '•').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&reg;|&trade;/g, '');

async function ordinary() {
  const sm = await get('https://theordinary.com/sitemap-en_US.xml');
  const urls = [...sm.matchAll(/<loc>([^<]+\.html)<\/loc>/g)].map((m) => m[1]);
  const rows = [];
  for (const url of urls) {
    try {
      const h = await get(url);
      const ld = h.match(/<script type="application\/ld\+json">\s*(\{"@context":"http:\/\/schema\.org\/","@type":"Product".*?)<\/script>/s);
      const name = ld ? JSON.parse(ld[1]).name : null;
      const cat = h.match(/"category":"([^"]*)"/)?.[1] ?? '';
      const ing = h.match(/data-original-ingredients="([^"]*)"/)?.[1];
      rows.push({ url, name, category: cat, ingredients: ing ? decode(ing) : '' });
    } catch (e) { console.error('skip', url, e.message); }
    await sleep(250);
  }
  await writeFile(join(out, 'ordinary.json'), JSON.stringify(rows, null, 1));
  console.log('ordinary', rows.length);
}

async function cerave() {
  const sm = await get('https://a82962.sitemaphosting.com/4034207/sitemap.xml');
  const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => /cerave\.com\/skincare\/[^/]+\/[^/]+$/.test(u));
  const rows = [];
  for (const url of urls) {
    try {
      const h = await get(url);
      const cp = h.match(/catalogProducts: (\[\{.*?\}\]),\s*\n/s);
      if (!cp) continue;
      const p = JSON.parse(cp[1])[0];
      const blk = h.match(/<details class='keyIngredients-details'[\s\S]*?<\/summary>([\s\S]*?)<\/details>/);
      let ing = '';
      if (blk) {
        let txt = decode(blk[1].replace(/<br\s*\/?>|<\/p>|<\/div>/g, '\n').replace(/<[^>]+>/g, '')).replace(/&bull;|•/g, ',');
        txt = txt.split(/please be aware/i)[0];
        const act = txt.match(/active ingredients?\s*:\s*([^\n]*)/i)?.[1] ?? '';
        const inact = txt.match(/inactive ingredients?\s*:\s*([\s\S]*)/i)?.[1] ?? '';
        ing = (inact ? `${act}, ${inact}` : act && !/inactive/i.test(txt) && txt.replace(/active ingredients?\s*:[^\n]*/i, '').trim().length < 3 ? act : txt.replace(/^\s*ingredients?\s*:\s*/i, '')).replace(/\s+/g, ' ').replace(/(,\s*)+/g, ', ').replace(/^,\s*|\s*,\s*$/g, '').trim();
      }
      rows.push({ url, name: p.productName, category: p.categoryPath?.map((c) => c.Name).slice(1).join('/') ?? '', ean: p.eans?.[0] ?? p.upcs?.[0] ?? '', ingredients: ing });
    } catch (e) { console.error('skip', url, e.message); }
    await sleep(250);
  }
  await writeFile(join(out, 'cerave.json'), JSON.stringify(rows, null, 1));
  console.log('cerave', rows.length);
}

const SKIN_OBF = ['la-roche-posay', 'paula-s-choice', 'bioderma', 'neutrogena', 'avene', 'eucerin', 'garnier', 'nivea', 'vichy', 'cosrx', 'the-inkey-list', 'kiehl-s', 'clinique', 'the-ordinary', 'cerave'];
const HAIR_OBF = ['olaplex', 'k18', 'redken', 'kerastase', 'l-oreal-paris', 'elvive', 'garnier-fructis', 'pantene', 'head-shoulders', 'moroccanoil', 'dove', 'schwarzkopf', 'gliss', 'batiste', 'l-oreal-professionnel'];
const OBF = [...new Set([...SKIN_OBF, ...HAIR_OBF])];
async function obf() {
  for (const b of OBF) {
    const rows = [];
    for (let page = 1; page <= 20; page++) {
      const j = JSON.parse(await get(`https://world.openbeautyfacts.org/api/v2/search?brands_tags=${b}&page_size=100&page=${page}&fields=code,product_name,brands,categories_tags,ingredients_text,ingredients_text_en,unique_scans_n`));
      rows.push(...j.products);
      if (page >= (j.page_count ?? 1)) break;
      await sleep(300);
    }
    await writeFile(join(out, `obf-${b}.json`), JSON.stringify(rows));
    console.log('obf', b, rows.length);
  }
}

const which = process.argv[3] ?? 'all';
if (which === 'all' || which === 'ordinary') await ordinary();
if (which === 'all' || which === 'cerave') await cerave();
if (which === 'all' || which === 'obf') await obf();
