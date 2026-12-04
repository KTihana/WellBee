// Eating window: Diary row before/after "Use this", Today status at 12:00 and 22:00. HEADLESS ONLY.
// Usage: [ENGINE=webkit] node scripts/shots/eating-window.mjs [phone|desktop] [light|mono|lavender] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const eng = process.env.ENGINE === 'webkit' ? 'wk' : 'cr';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const browser = await (process.env.ENGINE === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((l) => { if (!localStorage.getItem('wellbee-settings')) localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); }, lang);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = (extra = '') => { const p = [theme === 'light' ? '' : `theme=${theme}`, extra].filter(Boolean).join('&'); return p ? `?${p}` : ''; };
async function open(hash, at) {
  await page.goto(`http://localhost:3000/${q(at ? `at=${at}` : '')}#${hash}`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 2500 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  else if (await page.locator('.keypad__key--ok').waitFor({ timeout: 1500 }).then(() => true, () => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 1500 }).then(() => true, () => false)) await later.click();
  await page.waitForLoadState('networkidle'); await page.waitForTimeout(500);
}
const shot = async (name, locator) => { const f = path.join(OUT, `ewin-${form}-${theme}-${lang}-${eng}-${name}-${ts()}.png`); await (locator ? page.locator(locator).first().screenshot({ path: f }) : page.screenshot({ path: f })); console.log(f); };

await open('/nutrition/diary');
await page.locator('[data-testid=eating-window]').waitFor({ timeout: 8000 }).catch(async () => { await page.screenshot({ path: path.join(OUT, 'ewin-debug.png') }); console.log(page.url(), errors.join('|')); throw new Error('no row'); });
check('label recommended', /Recommended|Preporu/.test(await page.locator('[data-testid=eating-window-label]').innerText()));
await shot('diary-before');
await page.locator('[data-testid=eating-window-use]').click();
await page.waitForTimeout(300);
check('label yours', /Your|Tvoj/.test(await page.locator('[data-testid=eating-window-label]').innerText()));
check('use gone', (await page.locator('[data-testid=eating-window-use]').count()) === 0);
await shot('diary-after');
await page.locator('[data-testid=eating-window-why]').click();
await page.waitForTimeout(300);
await shot('diary-why', '[data-testid=eating-window]');
const next = lang === 'en' ? '14:00' : '14:00';
await open('/today', '12:00');
await page.locator('[data-testid=eating-status]').waitFor();
const t1 = await page.locator('[data-testid=eating-status]').innerText();
check('12:00 eating, 8 h left', /8 h/.test(t1) && await page.locator('[data-testid=eating-status]').getAttribute('data-state') === 'eating', t1);
await shot('today-1200');
await open('/today', '22:00');
await page.locator('[data-testid=eating-status]').waitFor();
const t2 = await page.locator('[data-testid=eating-status]').innerText();
check('22:00 not eating, eating in 10 h 30 min', /10 h 30|10 h 30/.test(t2) && await page.locator('[data-testid=eating-status]').getAttribute('data-state') === 'not', t2);
check('no duplicate last-by', (await page.locator('[data-testid=eaten-last-by]').count()) === 0);
await shot('today-2200');
// stop using it: status disappears, recommended label back
await open('/nutrition/diary');
await page.locator('[data-testid=eating-window-why]').click();
await page.locator('[data-testid=eating-window-stop]').click();
await page.waitForTimeout(300);
check('stopped -> recommended', /Recommended|Preporu/.test(await page.locator('[data-testid=eating-window-label]').innerText()));
await open('/today', '22:00');
check('no status when not applied', (await page.locator('[data-testid=eating-status]').count()) === 0);
check('last-by recommended after 17', /Recommended|Preporu/.test(await page.locator('[data-testid=eaten-last-by]').innerText().catch(() => '')));
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(fails ? 1 : 0);
