// Fitness > Body in Sample data mode, WebKit, headless. [MONO=1] [DESKTOP=1] node scripts/shot-fitness-body.mjs [tag]
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const tag = process.argv[2] ?? 'body';
const th = process.env.MONO ? '?theme=mono' : '';
const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { sessionStorage.setItem('wellbee.sample', '1'); } catch { /* */ } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.goto(`http://localhost:3000/${th}#/fitness/body`, { waitUntil: 'load' });
await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 });
await page.locator('[data-testid=fit-body]').waitFor({ timeout: 30000 }); await page.waitForTimeout(1500);
const f = path.join(OUT, `${tag}-${process.env.DESKTOP ? 'desktop-' : ''}${process.env.MONO ? 'mono-' : ''}${stamp}.png`);
await page.screenshot({ path: f, fullPage: true }); console.log(f, await page.locator('[data-testid=fit-body] > .sortable-item').count(), 'cards');
await browser.close();
