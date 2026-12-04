// Screenshots of Skin care > Products with the Face masks section: phone light + mono (shelf with counts, history, Why? open) and desktop, WebKit, headless, own profile.
// Usage: node scripts/shots/masks.mjs [baseUrl]   -> screenshots/masks-*.png
import { webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
mkdirSync('screenshots', { recursive: true });
async function unlock(page) {
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.locator('.lock').waitFor({ timeout: 8000 }).catch(() => {});
  if (await page.locator('.lock').isVisible()) {
    const create = await page.locator('[data-testid=create-pin]').isVisible();
    await pin(); if (create) { await page.waitForTimeout(300); await pin(); }
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  }
}
const browser = await webkit.launch({ headless: true });
for (const [name, w, h, theme] of [['phone-light', 390, 844, ''], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, '']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/skincare/products`, { waitUntil: 'networkidle' });
  await unlock(page); await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts');
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser' }); await log.logService('skinShelf').create({ name: 'Daily moisturiser', type: 'moisturiser' });
    const mk = async (name, brand, packLeft) => (await log.logService('skinShelf').create({ name, type: 'mask', info: { brand }, ...(packLeft ? { packLeft } : {}) })).record;
    const a = await mk('Hydro Hyaluron Express sheet mask', 'CV Cadea Vera', 4);
    const b = await mk('Bye Bye Dry Skin Face Mask Nourishing', 'Nivea', 2);
    await mk('Vital Anti-Falten Pflegemaske', 'bevola');
    await log.logService('skinLog').create({ kind: 'mask', date: day(3), maskId: a.id, maskCounted: true });
    await log.logService('skinLog').create({ kind: 'mask', date: day(9), maskId: b.id, maskCounted: true });
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `screenshots/masks-${name}.png`, fullPage: true });
  await page.locator('[data-testid=skin-mask-why-toggle]').click(); await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/masks-${name}-why.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
console.log('done');
