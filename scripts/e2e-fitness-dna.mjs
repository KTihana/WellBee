// Fitness DNA (Phase 2) end to end: a throwaway profile imports a SYNTHETIC genotype file (ACTN3 power, AMPD1 and GDF5 variants, COL5A1 preliminary),
// then Today shows the DNA tips with "Why?" (gene, genotype, evidence, gene explainer); a profile without DNA shows nothing DNA-related. HEADLESS ONLY.
// Usage: [MONO=1] [DESKTOP=1] node scripts/e2e-fitness-dna.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import markers from '../src/data/dna/markers.json' with { type: 'json' };
import { toMyHeritage } from '../src/lib/dna/testFixtures.ts';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const th = process.env.MONO ? '?theme=mono' : '';
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };
const M = markers.markers;
const rows = Object.entries({ rs1815739: 0, rs17602729: 2, rs143383: 2, rs12722: 2 }).map(([rsid, n], i) => {
  const m = M.find((x) => x.rsid === rsid); const eff = m.effectAllele; const oth = m.alleles.find((a) => a !== eff);
  return { rsid, chr: '1', pos: i + 1, gt: n === 2 ? eff + eff : oth + oth };
});
const FILE = path.join(os.tmpdir(), 'wellbee-fitness-dna.csv');
await writeFile(FILE, toMyHeritage(rows));

for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  for (const withDna of [false, true]) {
    const browser = await engine.launch({ headless: true });
    const page = await (await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } })).newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const pin = async (p = PIN) => { for (const d of p) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    const t = (id) => page.locator(`[data-testid=${id}]`);
    await page.goto(`${BASE}/${th}#/dna`, { waitUntil: 'networkidle' });
    if (await t('create-pin').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = t('setup-later');
    if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(500);
    if (withDna) {
      await t('dna-import-input').setInputFiles(FILE);
      await t('pin-protect').waitFor();
      await pin();
      await t('dna-import-done').waitFor({ timeout: 30000 });
    }
    await page.goto(`${BASE}/${th}#/fitness/today`); await page.reload({ waitUntil: 'networkidle' });
    if (await t('unlock').isVisible().catch(() => false)) await pin();
    await t('fitness-page').waitFor({ timeout: 10000 });
    await page.locator('[data-testid=fit-routine-card], [data-testid=fit-rest], [data-testid=steps-card]').first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    const tag = `${name}-${withDna ? 'dna' : 'nodna'}`;
    if (!withDna) {
      if (await t('fit-tips').count()) fail(`${tag}: DNA tips shown without DNA`);
      if (/DNA|DNK/.test((await t('fitness-page').textContent()) ?? '')) fail(`${tag}: DNA wording without DNA`);
    } else {
      await t('fit-tips').waitFor({ timeout: 8000 }).catch(() => fail(`${tag}: no DNA tips`));
      const n = await t('fit-tip').count();
      if (n < 2) fail(`${tag}: expected rep range + joint/recovery tips, got ${n}`);
      const body = (await t('fit-tips').textContent()) ?? '';
      if (/COL5A1/.test(body)) fail(`${tag}: a preliminary marker changed a default`);
      await t('fit-tip-why').first().click();
      const why = (await t('fit-tip-why-body').first().textContent()) ?? '';
      // the shared DnaReason block (commit 7210a23): gene and what it does, evidence chip, source link
      if (!/ACTN3/.test(why)) fail(`${tag}: Why? lacks the gene ACTN3: ${why.slice(0, 120)}`);
      if (!(await t('fit-tip-why-body').first().locator('.dna-badge--strong, .dna-badge--moderate').count())) fail(`${tag}: Why? lacks the evidence chip`);
      if (!/alpha-actinin|actinin|protein|protein/i.test(why)) fail(`${tag}: Why? lacks the gene explainer`);
    }
    await page.screenshot({ path: path.join(OUT, `fitdna-${tag}-${process.env.DESKTOP ? 'desktop-' : ''}${process.env.MONO ? 'mono-' : ''}${stamp}.png`), fullPage: !!process.env.DESKTOP });
    if (errs.length) fail(`${tag} errors: ${errs.join(' | ')}`);
    console.log(tag, failed ? 'FAILED' : 'ok');
    await browser.close();
  }
}
process.exit(failed ? 1 : 0);
