// Headless check of photo food suggestions (Add food sheet). Dev server must be running.
// Usage: node scripts/shots/food-photo.mjs [--phone] [--mono] [--webkit] [--hr] [--shots] [--all]
//   Feeds each fixture in tests/fixtures/food-photos/ through the file input, prints the top-3 rows, asserts at least one row per photo,
//   taps the first mapped row (checks it is logged with an Undo toast and the row is marked done in place). --shots saves screenshots/.
import { chromium, webkit } from 'playwright';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIX = path.join(ROOT, 'tests', 'fixtures', 'food-photos');
const f = process.argv.slice(2);
const phone = f.includes('--phone'), mono = f.includes('--mono'), wk = f.includes('--webkit'), hr = f.includes('--hr'), shots = f.includes('--shots'), all = f.includes('--all');
const tag = `${phone ? 'phone' : 'desktop'}${mono ? '-mono' : ''}${wk ? '-webkit' : ''}${hr ? '-hr' : ''}`;
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})/, '$1-');
const PIN = '246810';
const pin = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };

const browser = await (wk ? webkit : chromium).launch({ headless: true });
let failed = 0;
try {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  await ctx.addInitScript((l) => { try { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* */ } }, hr ? 'hr' : 'en');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://localhost:3000/${mono ? '?theme=mono' : ''}#/nutrition/diary`);
  const create = page.locator('[data-testid=create-pin]'), unlock = page.locator('[data-testid=unlock]');
  await Promise.race([create.waitFor({ timeout: 4000 }), unlock.waitFor({ timeout: 4000 })]).catch(() => {});
  if (await create.isVisible()) { await pin(page); await page.waitForTimeout(150); await pin(page); } else if (await unlock.isVisible()) await pin(page);
  await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);
  await mkdir(path.join(ROOT, 'screenshots'), { recursive: true });
  const files = (await readdir(FIX)).filter((n) => n.endsWith('.jpg')).filter((n) => all || n === 'ice-cream.jpg' || n === 'hamburger.jpg');
  for (const [k, name] of files.entries()) {
    await page.locator('[data-testid=add-food-btn]').first().click();
    await page.locator('[data-testid=add-food]').waitFor();
    await page.waitForTimeout(300);
    if (k === 0 && shots) await page.screenshot({ path: path.join(ROOT, 'screenshots', `foodphoto-sheet-${tag}-${stamp}.png`) });
    const t0 = Date.now();
    await page.locator('[data-testid=food-photo-input]').setInputFiles(path.join(FIX, name));
    await page.waitForTimeout(150);
    if (k === 0 && shots) await page.screenshot({ path: path.join(ROOT, 'screenshots', `foodphoto-loading-${tag}-${stamp}.png`) });
    const ok = await page.locator('[data-testid=photo-picks]').waitFor({ timeout: 120000 }).then(() => true, () => false);
    const rows = ok ? await page.locator('[data-testid=photo-pick]').allInnerTexts() : [];
    console.log(`${name}: ${ok ? 'ok' : 'NO PICKS'} in ${((Date.now() - t0) / 1000).toFixed(1)} s`, rows.map((r) => r.replace(/\s+/g, ' ')));
    if (!ok || rows.length < 1) { failed++; await page.keyboard.press('Escape'); continue; }
    if (shots) await page.screenshot({ path: path.join(ROOT, 'screenshots', `foodphoto-picks-${name.replace('.jpg', '')}-${tag}-${stamp}.png`) });
    const mapped = page.locator('[data-testid=photo-pick]:has(svg.lucide-plus)').first();
    if (await mapped.count()) {
      const pos = async () => (await page.locator('[data-testid=photo-pick], [data-testid=photo-none], [data-testid=food-results]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))).join(',');
      const before = await pos();
      await mapped.click();
      await page.waitForTimeout(500);
      const after = await pos();
      const toast = await page.locator('[role=status], .toast').allInnerTexts();
      const done = await page.locator('[data-testid=photo-pick][data-done]').count();
      console.log('  tapped: done rows', done, 'positions', before, '->', after, 'toast', toast.join(' | ').replace(/\s+/g, ' ').slice(0, 120));
      if (done !== 1 || before !== after) failed++;
      if (shots) await page.screenshot({ path: path.join(ROOT, 'screenshots', `foodphoto-logged-${tag}-${stamp}.png`) });
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
} finally { await browser.close(); }
console.log(failed ? `FAILED ${failed}` : 'PASS');
process.exit(failed ? 1 : 0);
