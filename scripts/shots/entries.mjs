// Dev-only e2e + screenshots for diary entries: edit sheet, swipe-remove, drag between meals. HEADLESS ONLY.
// Usage: node scripts/shots/entries.mjs [phone|desktop] [light|night] [en|hr]   (dev server on :3000). Saves to screenshots/.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });
const checks = [];
const check = (name, ok, extra = '') => { checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/#/nutrition/diary${theme === 'mono' ? '?theme=mono' : ''}`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);

// seed through the app's own modules
await page.evaluate(async () => {
  const d = await import('/src/features/nutrition/diary.ts');
  const fe = await import('/src/features/nutrition/foodEntry.ts');
  const foods = await import('/src/lib/foods/index.ts');
  const svc = (await import('/src/lib/log/index.ts')).logService('foodLog');
  const hr = document.documentElement.lang === 'hr';
  const day = d.dayKeyOf();
  const mk = async (id, grams, meal, time, pieces) => { const f = await foods.getFood(id); await svc.create(fe.entryFromFood(f, grams, meal, day, time, fe.foodName(f, hr ? 'hr' : 'en'), undefined, 'manual', pieces)); };
  await mk('u-2346396', 40, 'breakfast', '08:05');
  await mk('u-1105314', 115, 'breakfast', '08:15');
  await mk('u-335240', 64, 'lunch', '13:00');
  await mk('off-8000500032237', 25, 'lunch', '13:20', 2);
  await mk('u-1999633', 80, 'dinner', '19:00');
  await mk('u-1750341', 180, 'snack', '16:00');
});
await page.waitForTimeout(900);
const shot = async (name) => { const f = path.join(OUT, `entries-${name}-${form}-${theme}-${lang}-${ts()}.png`); await page.screenshot({ path: f }); console.log('SHOT', f); };
const kcal = async (m) => Number((await page.locator(`[data-testid=meal-${m}] [data-testid=meal-kcal]`).textContent().catch(() => '0')).replace(/\D/g, '') || 0);
const items = (m) => page.locator(`[data-testid=meal-${m}] [data-testid=diary-item]`);
const ferrero = () => page.locator('[data-testid=diary-item]', { hasText: 'Ferrero' });
const cdp = phone ? await ctx.newCDPSession(page) : null;
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const centre = async (loc) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
const scrollTo = (sel) => page.evaluate((s) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70); }, sel);

await scrollTo('[data-testid=meals]');
await page.waitForTimeout(300);
const before = { lunch: await kcal('lunch'), snack: await kcal('snack') };
console.log('before', before);
await shot('meals');

// ---- edit sheet
await ferrero().click();
await page.waitForTimeout(400);
check('edit sheet opens with meal switcher', await page.locator('[data-testid=meal-switch]').isVisible());
await shot('sheet');
await page.locator('[data-testid=switch-snack]').click();
await page.locator('[data-testid=pieces-plus]').click();
await page.locator('[data-testid=entry-save]').click();
await page.waitForTimeout(700);
check('sheet: Ferrero moved to snacks (3 pieces)', (await items('snack').filter({ hasText: 'Ferrero' }).count()) === 1 && (await items('snack').filter({ hasText: '3 ' }).count()) >= 1);
// undo
await page.locator('.snack__action').click(); await page.waitForTimeout(700);
check('sheet edit Undo restores lunch', (await items('lunch').filter({ hasText: 'Ferrero' }).count()) === 1 && (await kcal('lunch')) === before.lunch);

// ---- swipe / hover remove
if (phone) {
  await scrollTo('[data-testid=meals]'); await page.waitForTimeout(200);
  let { x, y, b } = await centre(ferrero());
  await touch('touchStart', x + 60, y);
  for (let i = 1; i <= 6; i++) await touch('touchMove', x + 60 - i * 16, y + 1);
  await touch('touchEnd');
  await page.waitForTimeout(400);
  check('swipe reveals Remove', await page.locator('[data-testid=swipe-remove][data-open]').isVisible());
  await shot('swipe');
  await page.locator('[data-testid=swipe-remove]').filter({ visible: true }).first().click();
  await page.waitForTimeout(700);
  check('tap Remove removes Ferrero', (await ferrero().count()) === 0);
  await page.locator('.snack__action').click(); await page.waitForTimeout(700);
  check('Undo restores Ferrero', (await ferrero().count()) === 1);
  // full swipe
  ({ x, y, b } = await centre(ferrero()));
  await touch('touchStart', x + 100, y);
  for (let i = 1; i <= 12; i++) await touch('touchMove', x + 100 - i * 25, y + 1);
  await touch('touchEnd');
  await page.waitForTimeout(700);
  check('full swipe removes', (await ferrero().count()) === 0);
  await page.locator('.snack__action').click(); await page.waitForTimeout(700);
  check('Undo after full swipe', (await ferrero().count()) === 1);
} else {
  await ferrero().hover(); await page.waitForTimeout(200);
  await shot('hover');
  await page.locator('[data-testid=meal-lunch] [data-testid=hover-remove]', { }).nth(1).click();
  await page.waitForTimeout(600);
  check('hover icon removes', (await ferrero().count()) === 0);
  await page.locator('.snack__action').click(); await page.waitForTimeout(700);
  check('Undo restores', (await ferrero().count()) === 1);
  // keyboard
  await ferrero().focus(); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(600);
  check('Alt+Down moves to dinner', (await items('dinner').filter({ hasText: 'Ferrero' }).count()) === 1);
  await page.locator('.snack__action').click(); await page.waitForTimeout(700);
}

// ---- scroll still works (vertical touch swipe does not remove / drag)
if (phone) {
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200);
  const { x, y } = await centre(page.locator('[data-testid=meals]'));
  const y0 = await page.evaluate(() => window.scrollY);
  const row = await centre(items('breakfast').first());
  await touch('touchStart', row.x, Math.min(row.y, 700));
  for (let i = 1; i <= 8; i++) await touch('touchMove', row.x, Math.min(row.y, 700) - i * 20);
  await touch('touchEnd');
  await page.waitForTimeout(500);
  const y1 = await page.evaluate(() => window.scrollY);
  check('vertical swipe scrolls the page', y1 > y0, `${y0} -> ${y1}`);
  check('and removed nothing', (await page.locator('[data-testid=diary-item]').count()) === 6);
}

// ---- drag Ferrero Lunch -> Snacks
await scrollTo('[data-testid=meals]'); await page.waitForTimeout(300);
const from = await centre(ferrero());
const target = await centre(page.locator('[data-testid=meal-snack] .meal__head'));
if (phone) {
  await touch('touchStart', from.x, from.y);
  await page.waitForTimeout(450);
  const steps = 14;
  for (let i = 1; i <= steps; i++) { await touch('touchMove', from.x, from.y + ((target.y - from.y) * i) / steps); await page.waitForTimeout(16); }
  await page.waitForTimeout(250);
  check('snack section highlighted mid-drag', await page.locator('[data-testid=meal-snack].meal--over').count() === 1);
  await shot('drag');
  await touch('touchEnd');
} else {
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  const steps = 14;
  for (let i = 1; i <= steps; i++) { await page.mouse.move(from.x, from.y + ((target.y - from.y) * i) / steps); await page.waitForTimeout(16); }
  await page.waitForTimeout(250);
  check('snack section highlighted mid-drag', await page.locator('[data-testid=meal-snack].meal--over').count() === 1);
  await shot('drag');
  await page.mouse.up();
}
await page.waitForTimeout(800);
const after = { lunch: await kcal('lunch'), snack: await kcal('snack') };
console.log('after', after);
check('Ferrero now in Snacks', (await items('snack').filter({ hasText: 'Ferrero' }).count()) === 1 && (await items('lunch').filter({ hasText: 'Ferrero' }).count()) === 0);
check('kcal per meal updated', after.lunch < before.lunch && after.snack > before.snack, JSON.stringify({ before, after }));
await shot('moved');
await page.locator('.snack__action').click(); await page.waitForTimeout(800);
const undone = { lunch: await kcal('lunch'), snack: await kcal('snack') };
check('Undo restores both meal totals', undone.lunch === before.lunch && undone.snack === before.snack, JSON.stringify(undone));
// Today "Eaten today" in sync
await page.goto('http://localhost:3000/#/', { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
check('Today shows Eaten today', await page.locator('.eaten').count() > 0);
await browser.close();
console.log(checks.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
process.exit(checks.every(Boolean) ? 0 : 1);
