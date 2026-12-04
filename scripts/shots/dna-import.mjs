// DNA in-app import e2e + screenshots, SYNTHETIC fixture only (generated from the marker DB, never a real file). HEADLESS ONLY.
// Usage: node scripts/shots/dna-import.mjs [phone|desktop] [light|night] [en|hr] [stage]
// stages: empty | pin | wrong | done | settings | confirm | nutrition | nutrition-why
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import markers from '../../src/data/dna/markers.json' with { type: 'json' };
import { demoGenotypeRows } from '../../src/features/dna/demo.ts';
import { toMyHeritage } from '../../src/lib/dna/testFixtures.ts';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'done'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });
const FILE = path.join(os.tmpdir(), 'wellbee-synthetic-dna.csv');
await writeFile(FILE, toMyHeritage(demoGenotypeRows(markers.markers)));
const checks = [];
const check = (name, ok) => { checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const PIN = '246810';
const pin = async (p = PIN) => { for (const d of p) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
const go = (hash) => page.goto(`http://localhost:3000/${q}#${hash}`, { waitUntil: 'networkidle' });
await go('/dna');
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
const shot = async (name) => { await page.waitForTimeout(300); const f = path.join(OUT, `dna-${name}-${form}-${theme}-${lang}-${ts()}.png`); await page.screenshot({ path: f, fullPage: stage.startsWith('nutrition') || stage === 'settings' || stage === 'confirm' }); console.log(f); };

check('empty state with one button', await page.locator('[data-testid=dna-import-button]').isVisible());
if (stage === 'empty') { await shot('empty'); }
else {
  await page.locator('[data-testid=dna-import-input]').setInputFiles(FILE);
  await page.locator('[data-testid=pin-protect]').waitFor();
  check('PIN sheet appears after picking the file', true);
  check('nothing stored before the PIN', await page.locator('[data-testid=dna-import-done]').count() === 0);
  if (stage === 'pin') await shot('pin');
  await pin('111111');
  await page.waitForTimeout(500);
  check('wrong PIN shows the lock-screen error', await page.locator('[data-testid=protect-error]').innerText().then((t) => t.length > 0));
  check('sheet stays open after a wrong PIN', await page.locator('[data-testid=pin-protect]').isVisible());
  if (stage === 'wrong') await shot('wrong');
  await pin();
  await page.locator('[data-testid=dna-import-done]').waitFor({ timeout: 30000 });
  check('summary after the right PIN', true);
  const text = await page.locator('[data-testid=dna-import-done]').innerText();
  check('summary has counts only', /\d/.test(text) && !/rs\d{3,}/.test(text));
  if (stage === 'done') await shot('done');
  if (stage === 'settings' || stage === 'confirm') {
    await go('/settings/settings');
    await page.locator('[data-testid=dna-settings]').waitFor();
    check('settings shows the DNA state', await page.locator('[data-testid=dna-settings-state]').isVisible());
    if (stage === 'confirm') { await page.locator('[data-testid=dna-remove]').click(); await page.locator('[data-testid=dna-remove-confirm]').waitFor(); }
    await page.locator('[data-testid=dna-settings]').scrollIntoViewIfNeeded();
    await shot(stage);
  }
  if (stage.startsWith('nutrition')) {
    await go('/nutrition/diary');
    await page.locator('[data-testid=nutrients-toggle]').click();
    await page.locator('[data-testid=nutrients]').waitFor();
    check('some nutrient shows a DNA Why?', await page.locator('[data-testid^=dna-why-][data-testid$=-toggle]').count() > 0);
    if (stage === 'nutrition-why') { await page.locator('[data-testid^=dna-why-][data-testid$=-toggle]').first().click(); await page.locator('[data-testid^=dna-why-][data-testid$=-body]').first().scrollIntoViewIfNeeded(); }
    await shot(stage);
  }
}
check('no page errors', errors.length === 0);
if (errors.length) console.log(errors.join('\n'));
await browser.close();
process.exit(checks.every(Boolean) ? 0 : 1);
