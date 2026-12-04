// Cycle flow + cramps question: shots, tap checks, no-shift check. HEADLESS ONLY.
// Usage: [BROWSER=webkit] node scripts/shots/cycle-question.mjs [phone|desktop] [light|mono] [en|hr] [period|prompt|hidden|history]
// period = day 3 of an open period, prompt = 2 days before the predicted start, hidden = mid-cycle (question must not show), history = past cycle with logged days (day sheet + history page)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'period'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = () => new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const web = process.env.BROWSER === 'webkit';
const browser = await (web ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(([l]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), [lang]);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/${theme === 'mono' ? '?theme=mono' : ''}#/cycle`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1800);
const LATEST = { period: 2, prompt: 26, hidden: 10, history: 18 }[stage];
await page.evaluate(async ({ latest, open }) => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const today = dayKey();
  let off = latest; const starts = [off];
  for (const g of [28, 29, 27, 28]) { off += g; starts.push(off); }
  for (const [i, o] of starts.entries()) { const start = addDays(today, -o); await logService('periods').create(i === 0 && open ? { start } : { start, end: addDays(start, 4) }); }
  const prev = addDays(today, -starts[1]);
  const rows = [[0, { flow: 3, cramps: 4 }], [1, { flow: 2, cramps: 3 }], [2, { flow: 1, cramps: 1 }], [3, { flow: 0, cramps: 0 }], [4, { flowNone: true }]];
  for (const [i, v] of rows) await logService('cycleDays').create({ date: addDays(prev, i), symptoms: i === 1 ? ['headache'] : [], ...v });
  await logService('cycleDays').create({ date: addDays(today, -starts[2]), flow: 2, symptoms: ['cramps'] }); // older entry: cramps symptom tick
}, { latest: LATEST, open: stage === 'period' });
await page.waitForTimeout(900);
await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(300);
await page.evaluate(() => { location.hash = '#/cycle'; }); await page.waitForTimeout(900);
const shot = async (name) => { const f = path.join(OUT, `cycleq-${name}-${form}-${theme}-${lang}${web ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const card = page.locator('[data-testid=cycle-question]');
const overflow = async () => check('no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
const box = () => card.evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height * 10) / 10, Math.round(r.width * 10) / 10]; });
const pressed = (id) => page.locator(`[data-testid=${id}]`).first().getAttribute('aria-pressed');

if (stage === 'hidden') {
  check('question hidden mid-cycle', await card.count() === 0); await shot('hidden'); await overflow();
} else if (stage === 'history') {
  check('question hidden', await card.count() === 0);
  await page.locator(`[data-testid=cycle-strip] .cycle-day`).nth(0).click({ force: true }).catch(() => {});
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.evaluate(() => { location.hash = '#/cycle/history'; }); await page.waitForTimeout(900);
  await shot('history'); await overflow();
  await page.locator('[data-testid=hist-card]').nth(1).locator('button').first().click(); await page.waitForTimeout(500);
  await shot('history-sheet');
  check('sheet has flow + cramps', await page.locator('.sheet [data-testid=flow-answer]').count() === 1 && await page.locator('.sheet [data-testid=cramps-0]').count() === 1);
} else {
  check('question visible', await card.count() === 1);
  await card.scrollIntoViewIfNeeded(); await shot('before'); await overflow();
  const b0 = await box();
  check('colour waits without flow', await page.locator('[data-testid=colour-dark]').isDisabled());
  await page.locator('[data-testid=flow-medium]').click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=colour-dark]').click(); await page.waitForTimeout(400);
  check('colour dark selected', (await pressed('colour-dark')) === 'true');
  const b1 = await box();
  await page.locator('[data-testid=cramps-3]').click(); await page.waitForTimeout(500);
  const b2 = await box();
  check('no size change on tap', b0.join() === b1.join() && b1.join() === b2.join(), `${b0} ${b1} ${b2}`);
  check('flow medium selected', (await pressed('flow-medium')) === 'true');
  check('cramps 3 selected', (await pressed('cramps-3')) === 'true');
  await shot('answered');
  await page.locator('[data-testid=flow-heavy]').click(); await page.waitForTimeout(400);
  check('colour kept when flow changes', (await pressed('colour-dark')) === 'true');
  check('change in place', (await pressed('flow-heavy')) === 'true' && (await pressed('flow-medium')) === 'false');
  await page.locator('[data-testid=flow-heavy]').click(); await page.waitForTimeout(400);
  check('tap again clears', (await pressed('flow-heavy')) === 'false');
  await page.locator('[data-testid=cramps-3]').click(); await page.waitForTimeout(400);
  check('colour cleared with flow', (await pressed('colour-dark')) === 'false' && await page.locator('[data-testid=colour-dark]').isDisabled());
  check('cramps cleared', (await pressed('cramps-3')) === 'false');
  await page.locator('[data-testid=cramps-0]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=flow-spot]').click(); await page.waitForTimeout(400);
  await shot('spot-none');
  // survives a remount
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(400); await page.evaluate(() => { location.hash = '#/cycle'; }); await page.waitForTimeout(800);
  check('saved answers survive', (await pressed('flow-spot')) === 'true' && (await pressed('cramps-0')) === 'true');
}
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(fails ? 1 : 0);
