// Peptides: switch the section on in Customize, add retatrutide, log doses, the after-dose check, a vial, the guide. HEADLESS ONLY.
// Usage: node scripts/shots/peptides.mjs [light|mono] [webkit|chromium] [phone|desktop]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'webkit', form = 'phone'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = 0; const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => { failed++; console.log('PAGEERROR', String(e)); });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `peptides-${n}-${theme}-${eng}-${form}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1200); };
// off by default: no nav item, a direct link shows the "off" page
check('no Peptides item while off', (await page.locator('.tabbar__row, .sidebar').getByText(/^Peptides$/).count()) === 0);
await go('peptides/today'); await shot('off');
await go('settings/settings');
await tid('section-peptides').click(); await page.waitForTimeout(500);
check('switch on', (await tid('section-peptides').getAttribute('aria-checked')) === 'true');
await shot('customize');
await go('peptides/today');
check('Today pills', (await page.locator('.subtabs a').count()) === 4);
await shot('today-empty');
await tid('pept-first').click(); await page.waitForTimeout(400);
await shot('peptide-sheet');
await tid('peptide-save').click(); await page.waitForTimeout(800);
await tid('pept-log').click(); await page.waitForTimeout(500);
await tid('dose-mg').fill('2'); await shot('dose-sheet');
check('suggested site marked', (await tid('site-name').textContent()).length > 3);
await tid('dose-save').click(); await page.waitForTimeout(900);
await shot('today-after-dose');
check('check card', (await tid('pept-check').count()) === 1);
await tid('eff-nausea-mild').click(); await tid('eff-fatigue-strong').click(); await page.waitForTimeout(500);
check('mild pressed', (await tid('eff-nausea-mild').getAttribute('aria-pressed')) === 'true');
// more history (older doses) + vial through the app's own services
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const pep = (await log.logService('peptideSetup').list()).find((x) => x.kind === 'peptide');
  const sites = ['thighR', 'armL', 'abdomenR', 'thighL'];
  for (const [i, s] of sites.entries()) await log.logService('peptideLog').create({ kind: 'dose', peptideId: pep.id, date: addDays(today, -7 * (i + 1)), time: '08:00', mg: i < 2 ? 2 : 1, site: s });
  await log.logService('peptideSetup').create({ kind: 'vial', peptideId: pep.id, strengthMg: 10, waterMl: 2, openedOn: addDays(today, -30), expiresOn: addDays(today, 8), fridge: true });
  const b = log.logService('bodyLog'); await b.create({ date: addDays(today, -40), weightKg: 66, source: 'manual' }); await b.create({ date: addDays(today, -1), weightKg: 64.5, source: 'manual' });
});
await go('peptides/today'); await shot('today');
check('supply note', (await tid('pept-notes').count()) === 1);
check('fridge line once', (await page.getByText(/fridge/i).count()) === 1);
await go('peptides/log'); await shot('log');
check('vitals weight', (await tid('pept-v-weight').count()) === 1);
await go('peptides/supplies'); await shot('supplies');
await tid('vial-row').first().click(); await page.waitForTimeout(500); await shot('vial-sheet');
check('concentration shown', (await tid('vial-conc').textContent()).includes('5'));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await go('peptides/guide'); await tid('pept-fold-flags-toggle').click(); await tid('pept-fold-sources-toggle').click(); await page.waitForTimeout(400); await shot('guide');
await go(''); await shot('home');
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
