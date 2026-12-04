// Routine builder walk (empty, filled with a starter, one exercise opened), WebKit, headless. [MONO=1] [DESKTOP=1] node scripts/shot-routine-builder.mjs [tag]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = 'http://localhost:3000', PIN = '246810';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const tag = process.argv[2] ?? 'rb';
const th = process.env.MONO ? '?theme=mono' : '';
const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 }, ...(process.env.HR ? { locale: 'hr-HR' } : {}) });
if (process.env.HR) await ctx.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 0 })));
const page = await ctx.newPage();
const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const t = (id) => page.locator(`[data-testid=${id}]`);
const shot = (n) => page.screenshot({ path: path.join(OUT, `${tag}-${n}-${process.env.DESKTOP ? 'desktop-' : ''}${process.env.HR ? 'hr-' : ''}${process.env.MONO ? 'mono-' : ''}${stamp}.png`), fullPage: true }).then(() => console.log(n));
await page.goto(`${BASE}/${th}#/`, { waitUntil: 'networkidle' });
if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = t('setup-later');
if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
await page.goto(`${BASE}/${th}#/fitness`); await page.reload({ waitUntil: 'networkidle' });
if (await t('unlock').isVisible().catch(() => false)) await enter();
await t('fitness-page').waitFor({ timeout: 8000 });
await page.evaluate(() => { location.hash = '/fitness/routine/new'; }); await page.waitForTimeout(800);
await shot('1-empty');
await t('fit-add-starter').first().click(); await page.waitForTimeout(300);
await shot('2-starter');
if (await t('fit-ex-open').count()) { await t('fit-ex-open').first().click(); await page.waitForTimeout(300); await shot('3-open'); }
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, `${tag}-4-scrollend-${process.env.HR ? 'hr-' : ''}${process.env.MONO ? 'mono-' : ''}${stamp}.png`) });
await browser.close();
