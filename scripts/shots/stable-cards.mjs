// Today cards must not change size on tap (Heads-up OK, Calm nudge Start / Not now). HEADLESS ONLY.
// Usage: [BROWSER=webkit] node scripts/shots/stable-cards.mjs [phone|desktop] [light|mono] [headsup|calm-later|calm-start]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', stage = 'headsup'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const wk = process.env.BROWSER === 'webkit';
const browser = await (wk ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
let bad = 0;
const check = (n, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = (theme === 'mono' ? 'theme=mono&' : '') + (stage.startsWith('calm') ? 'nudge=mood' : '');
await page.goto(`http://localhost:3000/?${q}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1500);
if (stage === 'headsup') {
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const today = dayKey(); const latest = 24;
    const starts = []; for (let i = 0; i < 6; i++) starts.push(latest + 28 * i);
    const abs = (o) => addDays(today, -o);
    for (const o of starts) await logService('periods').create({ start: abs(o), end: addDays(abs(o), 4) });
    for (const [i, o] of starts.entries()) {
      await logService('cycleDays').create({ date: abs(o), flow: 3, symptoms: i < 5 ? ['cramps'] : [] });
      if (i >= 1 && i <= 4) await logService('cycleDays').create({ date: addDays(abs(o), 25 + (i % 3)), symptoms: ['headache'] });
    }
    localStorage.removeItem('wellbee.pmsHeadsUp.dismissed');
  });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
  if (await page.locator('.lock').isVisible().catch(() => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForTimeout(1500); } // a reload locks the app
}
await page.waitForTimeout(1500);
const sel = stage === 'headsup' ? '[data-testid=checkin-headsup]' : '[data-testid=calm-nudge]';
const card = page.locator(sel);
if (await card.count() === 0) { console.log('FAIL card not shown'); process.exit(1); }
const box = () => card.evaluate((e) => { const r = e.getBoundingClientRect(); const n = e.parentElement; const sib = [...document.querySelectorAll('.page-grid > *, .page-grid *')].length; return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, top: Math.round(r.top + scrollY), docH: document.documentElement.scrollHeight }; });
const shot = async (n) => { const f = path.join(OUT, `stable-${stage}-${n}-${form}-${theme}${wk ? '-webkit' : ''}.png`); await card.scrollIntoViewIfNeeded(); await page.screenshot({ path: f }); console.log('SHOT', f); };
await shot('before'); const b = await box();
if (stage === 'headsup') await page.locator('[data-testid=headsup-ok]').click();
else await card.locator('button', { hasText: stage === 'calm-later' ? /Not now/ : /Start/ }).click();
await page.waitForTimeout(500);
if (stage === 'calm-start') await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(300);
await shot('after'); const a = await box();
check(`${stage} card present after`, await card.count() === 1);
check(`${stage} same box`, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(b)} -> ${JSON.stringify(a)}`);
await browser.close(); process.exit(bad ? 1 : 0);
