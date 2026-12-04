// Design-review shots: Mind (journal, meditate, cold, reflection, doctor, today) + Teeth bleeding + DNA (results, changes, marker sheet, short). Sample data; DNA is the SYNTHETIC demo only.
// Usage: node scripts/shots/mind-dna-design.mjs [chromium|webkit] [phone|desktop] [light|mono] [en|hr]   -> screenshots/mdd-<engine>-<form>-<theme>-<lang>-<name>.png (HEADLESS ONLY)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot } from './_boot.mjs';
const [eng = 'webkit', form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const phone = form === 'phone';
const { page } = await boot(browser, { w: phone ? 390 : 1280, h: phone ? 844 : 800, lang, theme, sample: true, hash: '/mind/journal' });
await page.evaluate(() => localStorage.setItem('wellbee-dna-demo', '1'));
const pageErrors = []; page.on('pageerror', (e) => pageErrors.push(String(e)));
const shot = async (name) => { const f = path.join(OUT, `mdd-${eng}-${form}-${theme}-${lang}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const go = async (h, sel) => { await page.evaluate((x) => { location.hash = `#${x}`; }, h); if (sel) await page.waitForSelector(sel, { timeout: 20000 }); await page.waitForTimeout(900); };
await go('/mind/journal'); await shot('journal');
await go('/mind/meditate'); await shot('meditate');
await page.locator('[data-testid=preset-custom]').click(); await page.waitForTimeout(200);
await page.locator('[data-testid=meditation-timer] .sheet__more').first().click().catch(() => {}); await page.waitForTimeout(300); await shot('meditate-custom-more');
await go('/mind/cold'); await shot('cold');
await go('/mind/screen'); await shot('reflection');
await go('/mind/doctor'); await shot('doctor');
await go('/mind/today?at=20:00'); await shot('today');
await go('/teeth/today'); await shot('teeth');
for (const v of ['short', 'results', 'changes']) { await go(`/dna?dnaDemo=1&view=${v}&lang=${lang}`, '.dna-views'); await shot(`dna-${v}`); }
await go(`/dna?dnaDemo=1&view=results&lang=${lang}&m=rs4680`, 'dialog.dna-sheet[open]'); await shot('dna-marker');
await go(`/dna?dnaDemo=1&view=changes&lang=${lang}`, '.dna-views');
await page.locator('[data-testid=dna-chg-row]').first().click(); await page.waitForTimeout(500); await shot('dna-change-sheet');
console.log(pageErrors.length ? `PAGEERRORS ${pageErrors.join(' | ')}` : 'no page errors');
await browser.close();
