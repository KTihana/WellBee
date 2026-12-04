// Headless check: Nutrition > Supplements lists only supplements she has (checklist ticks and the "My supplements" shelf); the add sheet offers the rest with a one-tap add.
// Usage: node scripts/shots/supp-owned.mjs [--phone] [--mono] [--webkit] [--hr] [--shots]   (dev server running; screenshots go to screenshots/supp-owned-*)
import { chromium, webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const f = process.argv.slice(2);
const phone = f.includes('--phone'), mono = f.includes('--mono'), wk = f.includes('--webkit'), hr = f.includes('--hr'), shots = f.includes('--shots');
const tag = `${phone ? 'phone' : 'desktop'}${mono ? '-mono' : ''}${wk ? '-webkit' : ''}${hr ? '-hr' : ''}`;
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PIN = '246810';
const pin = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
let failed = 0;
const check = (ok, m) => { console.log(ok ? 'ok  ' : 'FAIL', m); if (!ok) failed++; };

const browser = await (wk ? webkit : chromium).launch({ headless: true });
try {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  await ctx.addInitScript((l) => { try { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* */ } }, hr ? 'hr' : 'en');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://localhost:3000/${mono ? '?theme=mono' : ''}#/nutrition/supplements`);
  const create = page.locator('[data-testid=create-pin]'), unlock = page.locator('[data-testid=unlock]');
  await Promise.race([create.waitFor({ timeout: 4000 }), unlock.waitFor({ timeout: 4000 })]).catch(() => {});
  if (await create.isVisible()) { await pin(page); await page.waitForTimeout(150); await pin(page); } else if (await unlock.isVisible()) await pin(page);
  await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(800);
  const shot = (n) => shots && page.screenshot({ path: path.join(ROOT, 'screenshots', `supp-owned-${n}-${tag}-${stamp}.png`), fullPage: true });

  await page.locator('[data-testid=supplements]').waitFor();
  await page.waitForTimeout(600);
  check((await page.locator('[data-testid=supp-row]').count()) === 0, 'fresh start: no supplement rows (nothing pre-filled)');
  check((await page.locator('[data-testid^=supp-group-]').count()) === 0, 'fresh start: no empty groups render');
  await shot('0-empty');

  // she has two: one in the evening (own), one with food (a counted one); Zinc is recommended only
  await page.evaluate(async () => {
    const a = await import('/src/features/supplements/actions.ts');
    await a.saveItem(null, { name: 'Magnesium glycinate', dose: 300, doseUnit: 'mg', slot: 'evening', count: 40, pack: 60 });
    await a.saveItem(null, { name: 'Omega-3', dose: 1000, doseUnit: 'mg', slot: 'food', count: null, pack: null });
    // an old pre-filled guide item that she never added: must stay hidden
    const log = await import('/src/lib/log/index.ts');
    const fs = await import('/src/features/supplements/../../lib/supplements/stack.ts');
    await log.logService('supplements').create({ id: 'supp-d3k2', name: 'Vitamin D3 + K2', dose: 2000, doseUnit: 'IU', ...fs.slotFields('food'), schedule: { kind: 'everyNDays', startDate: '2026-11-01', interval: 1 }, reason: 'guide:d3k2' });
  });
  await page.waitForTimeout(900);
  check((await page.locator('[data-testid=supp-row]').count()) === 2, 'only the two she has are ticks');
  check(!(await page.locator('[data-testid=supp-row]', { hasText: 'D3' }).count()), 'old pre-filled guide item stays hidden');
  check((await page.locator('[data-testid^=supp-group-]').count()) === 2, 'groups: With food and Evening only (no empty Morning)');
  check((await page.locator('[data-testid=supp-product]').count()) === 2, 'the shelf lists the two she has');
  check(!(await page.locator('[data-testid=supp-product]', { hasText: 'D3' }).count()), 'old pre-filled guide item stays off the shelf');
  await shot('1-shelf');
  // the add sheet offers what she does not have (guide items), not what she has
  await page.locator('[data-testid=supp-add]').click();
  await page.locator('[data-testid=supp-addsheet]').waitFor();
  await page.waitForTimeout(300);
  const chips = await page.locator('[data-testid=supp-suggest]').allInnerTexts();
  console.log('recommended chips:', chips.map((c) => c.trim()));
  check(chips.some((c) => /D3/.test(c)) && chips.some((c) => /Zin|Cink/.test(c)) && !chips.some((c) => /Omega|Magnez|Magnesium/.test(c)), 'the add sheet lists what she does not have, not what she has');
  await shot('2-add-sheet');

  // one tap adds Zinc: it lands on the shelf and in With food
  await page.locator('[data-testid=supp-suggest]', { hasText: /Zin|Cink/ }).first().click();
  await page.waitForTimeout(900);
  check((await page.locator('[data-testid=supp-product]').count()) === 3, 'one tap adds it to the shelf');
  check(!!(await page.locator('[data-testid=supp-group-food] [data-testid=supp-row]', { hasText: /Zin|Cink/ }).count()), 'it sits in its timing group (With food) on the checklist');
  await shot('3-added');

  // Today: only owned supplements are ticks
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(1500);
  const pills = await page.locator('[data-testid=pill]').allInnerTexts();
  console.log('Today pills:', pills.map((p) => p.replace(/\s+/g, ' ')));
  check(!pills.some((p) => /D3/.test(p)), 'Today shows no recommended-only supplement');
  check(pills.length >= 1 && pills.length <= 3, 'Today shows the supplements she has (due now)');
  await shot('4-today');
} finally { await browser.close(); }
console.log(failed ? `FAILED ${failed}` : 'PASS');
process.exit(failed ? 1 : 0);
