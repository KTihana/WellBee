// DNA marker detail "Zašto?" in Croatian, SYNTHETIC demo profile only (?dnaDemo=1). HEADLESS ONLY.
// Usage: node scripts/shots/dna-hr.mjs [chromium|webkit] [light|mono] [phone|desktop]   (default: both engines, light, phone)
// Saves screenshots/dna-hr-<detail|meds>-<theme>-<browser>-<form>-<ts>.png. Never touches real DNA.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [bArg, theme = 'light', form = 'phone'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
let fail = 0;
for (const bn of bArg ? [bArg] : ['chromium', 'webkit']) {
  const browser = await (bn === 'webkit' ? webkit : chromium).launch({ headless: true });
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone && bn === 'chromium', deviceScaleFactor: 2, locale: 'hr-HR' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 0 })));
  const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`http://localhost:3000/?theme=${theme}#/dna?dnaDemo=1&lang=hr&view=results`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(800);
  await page.evaluate(() => { location.hash = '#/dna?dnaDemo=1&lang=hr&view=results'; });
  await page.waitForSelector('.dna-meds__item, .dna-row', { timeout: 15000 });
  await page.waitForTimeout(800);
  const shot = async (name) => { const f = path.join(OUT, `dna-hr-${name}-${theme}-${bn}-${form}-${ts}.png`); await page.screenshot({ path: f }); console.log('SHOT', f); };
  const overflow = async (label) => {
    const o = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('dialog[open] *, .dna-meds *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 0).map((e) => (e.textContent || '').trim().slice(0, 30)).slice(0, 5) }));
    if (o.x > 0 || o.cut.length) { console.log(`FAIL ${bn} ${label}: overflow ${o.x}px, clipped: ${o.cut.join(' | ')}`); fail++; }
  };
  // 1. a marker detail with "Zašto?" open (a marker that has a caveat and an interpretation)
  const rows = page.locator('.dna-row:not(.dna-meds__item)');
  let opened = false;
  for (const id of ['rs1801133', 'rs4680', 'rs762551']) {
    await page.evaluate((m) => { location.hash = `#/dna?dnaDemo=1&lang=hr&view=results&m=${m}`; }, id);
    if (await page.locator('dialog.dna-sheet[open]').waitFor({ timeout: 2500 }).then(() => true, () => false)) { opened = true; break; }
  }
  if (!opened) { await rows.first().click(); await page.locator('dialog.dna-sheet[open]').waitFor(); }
  const dlg = page.locator('dialog.dna-sheet[open]');
  await dlg.locator('.dna-finding__why').click();
  await page.waitForTimeout(500);
  const text = await dlg.innerText();
  const english = /\b(the|with|allele|about|higher|lower|risk of)\b/i.test(text.replace(/rs\d+/g, ''));
  console.log(`${english ? 'FAIL' : 'PASS'} ${bn} detail has no English words`); if (english) { fail++; console.log(text.slice(0, 600)); }
  await overflow('detail');
  await shot('detail');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = '#/dna?dnaDemo=1&lang=hr&view=results'; }); await page.waitForTimeout(600);
  if (errors.length) { console.log(`FAIL ${bn} page errors:\n${errors.join('\n')}`); fail++; }
  await browser.close();
}
process.exit(fail ? 1 : 0);
