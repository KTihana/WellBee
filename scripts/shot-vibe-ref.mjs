// Side-by-side references for Fitness Plan: Hair care Plan, Calendar, Skincare Plan, Fitness Plan week / month. WebKit, headless. [MONO=1] [DESKTOP=1] node scripts/shot-vibe-ref.mjs [tag]
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = 'http://localhost:3000', PIN = '246810';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const tag = process.argv[2] ?? 'vibe';
const th = process.env.MONO ? '?theme=mono' : '';
const suf = `${process.env.DESKTOP ? 'desktop-' : ''}${process.env.MONO ? 'mono-' : ''}${stamp}`;
const browser = await webkit.launch({ headless: true });
const page = await (await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } })).newPage();
const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const t = (id) => page.locator(`[data-testid=${id}]`);
await page.goto(`${BASE}/${th}#/`, { waitUntil: 'networkidle' });
if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = t('setup-later');
if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
for (const [name, hash] of [['hair-plan', '/haircare/plan'], ['skin-plan', '/skincare/plan'], ['calendar-month', '/calendar?view=month'], ['fit-plan-week', '/fitness/plan'], ['fit-today', '/fitness/today']]) {
  await page.goto(`${BASE}/${th}#${hash}`); await page.waitForTimeout(1500);
  if (await t('unlock').isVisible().catch(() => false)) await enter();
  await page.screenshot({ path: path.join(OUT, `${tag}-${name}-${suf}.png`), fullPage: true }); console.log(name);
}
await browser.close();
