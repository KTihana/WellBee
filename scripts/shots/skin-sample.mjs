// Skin care in Sample data mode, WebKit, phone 390x844, light theme, headless.
// Shots: Today, Plan (full + Evening card in view), Home, add-product sheet with "ess" typed.
// Usage: node scripts/shots/skin-sample.mjs
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'screenshots');
const d = new Date();
const p2 = (n) => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
const file = (what) => path.join(OUT, `skin-sample-${what}-${stamp}.png`);
const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { sessionStorage.setItem('wellbee.sample', '1'); } catch { /* */ } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
const open = async (hash, wait) => {
  await page.goto(`http://localhost:3000/${hash}`, { waitUntil: 'load' });
  await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 });
  await page.locator(wait).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
};
// Read step names of each routine card from the DOM (Morning / Evening)
const stepsOf = () => page.evaluate(() => {
  const out = {};
  document.querySelectorAll('[data-card^="skin-routine-"][data-card$="am"], [data-card^="skin-routine-"][data-card$="pm"]').forEach((card) => {
    const id = card.getAttribute('data-card');
    out[id] = [...card.querySelectorAll('[data-testid=skin-plan-step] .rt-step__name')].map((el) => el.textContent.trim());
  });
  return out;
});

// 1. Skincare Today
await open('#/skincare/today', '[data-testid=skin-steps]');
const todaySteps = await page.evaluate(() => {
  const groups = {};
  document.querySelectorAll('[data-testid=skin-when]').forEach((w) => { groups[w.textContent.trim()] = null; });
  const steps = [...document.querySelectorAll('[data-testid=skin-steps] [data-testid=skin-step]')].map((el) => el.innerText.split('\n').map((x) => x.trim()).filter(Boolean)[0]);
  return { whenButtons: Object.keys(groups), steps };
});
await page.screenshot({ path: file('today'), fullPage: true }); console.log(file('today'));
// Evening is a toggle on Today (Morning shown by default): read and shoot it too
const pm = page.locator('[data-testid=skin-when-pm]').first();
if (await pm.count()) {
  await pm.click(); await page.waitForTimeout(1200);
  todaySteps.evening = await page.evaluate(() => [...document.querySelectorAll('[data-testid=skin-steps] [data-testid=skin-step]')].map((el) => el.innerText.split('\n').map((x) => x.trim()).filter(Boolean)[0]));
  await page.screenshot({ path: file('today-evening'), fullPage: true }); console.log(file('today-evening'));
}

// 2. Plan
await open('#/skincare/plan', '[data-testid=skin-plan]');
await page.locator('[data-card="skin-routine-am"]').first().waitFor({ timeout: 30000 });
const planSteps = await stepsOf();
await page.screenshot({ path: file('plan'), fullPage: true }); console.log(file('plan'));
const evening = page.locator('[data-card="skin-routine-pm"]').first();
if (await evening.count()) {
  await evening.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: file('plan-evening') }); console.log(file('plan-evening'), '(viewport, Evening in view)');
} else console.log('NO EVENING CARD FOUND on Plan');

// 3. Main Today
await open('#/', '[data-testid=sample-banner]');
await page.screenshot({ path: file('home'), fullPage: true }); console.log(file('home'));

// 4. Add-product sheet on the skin shelf, typed "ess"
await open('#/skincare/products', '[data-testid=skin-add]');
await page.locator('[data-testid=skin-add]').click();
const name = page.locator('[data-testid=prod-search] input, input[data-testid=prod-search]').first();
await name.waitFor({ timeout: 10000 });
await name.click();
await name.pressSequentially('ess', { delay: 80 });
await page.waitForTimeout(1200);
await page.screenshot({ path: file('add-product-ess') }); console.log(file('add-product-ess'), '(viewport)');

console.log('TODAY STEPS', JSON.stringify(todaySteps, null, 1));
console.log('PLAN STEPS', JSON.stringify(planSteps, null, 1));
await browser.close();
