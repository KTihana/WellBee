// Headless repro: adds calendar items of every kind/option on http and https and checks they appear. Usage: node scripts/shots/cal-repro.mjs
import { chromium } from 'playwright';
const PIN = '246810';
const cases = [
  { title: 'T1 plain' },
  { title: 'T2 routine', kind: 'custom' },
  { title: 'T3 routine weekly', kind: 'custom', repeat: 'weekly' },
  { title: 'T4 workout every', kind: 'workout', repeat: 'every', time: 'evening', dur: 'other' },
  { title: 'T5 skin end', kind: 'skincare', repeat: 'weekly', end: '2026-12-31', time: 'morning' },
  { title: 'T6 supp dur', kind: 'supplement', dur: '30' },
  { title: 'T7 checkup', kind: 'checkup', date: '2026-11-12' },
];
for (const base of (process.env.BASES ?? 'http://localhost:3000,https://localhost:3443').split(',')) {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(base + '/#/calendar', { waitUntil: 'networkidle' });
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const create = page.locator('[data-testid=create-pin]');
  if (await create.waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 }); const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click(); }
  await page.waitForTimeout(500);
  await page.locator('[data-testid=view-week]').click();
  console.log('==', base);
  for (const c of cases) {
    await page.locator('[data-testid=cal-add]').click();
    await page.locator('[data-testid=cal-title]').fill(c.title);
    if (c.kind || c.repeat || c.time || c.dur || c.end || c.date) {
      await page.locator('[data-testid=cal-more]').click();
      if (c.kind) await page.locator(`[data-testid=kind-${c.kind}]`).click();
      if (c.date) await page.locator('input[type=date]').first().fill(c.date);
      if (c.time) await page.locator(`[data-testid=time-${c.time}]`).click();
      if (c.repeat) await page.locator(`[data-testid=repeat-${c.repeat}]`).click();
      if (c.end) await page.locator('input[type=date]').nth(1).fill(c.end);
      if (c.dur === 'other') { await page.locator('[data-testid=dur-other]').click(); await page.locator('input[type=number]').last().fill('50'); }
      else if (c.dur) await page.getByRole('button', { name: `${c.dur} min` }).click();
    }
    await page.locator('[data-testid=cal-save]').click();
    await page.waitForTimeout(500);
    const open = await page.locator('dialog[open]').count();
    // Does it show somewhere in the week (or after jumping to its date)?
    if (c.date) { await page.locator('[data-testid=view-day]').click(); }
    const found = await page.getByText(c.title, { exact: true }).count();
    if (c.date) await page.locator('[data-testid=view-week]').click();
    console.log(c.title.padEnd(22), 'sheetStillOpen=', open, 'foundInWeek=', found, c.date ? '(date elsewhere; week check approximate)' : '');
  }
  await page.goto(base + '/#/calendar/routines'); await page.waitForTimeout(800);
  console.log('routines list:', await page.locator('[data-testid=routine-row]').allInnerTexts());
  console.log('console:', errs.slice(0, 8));
  await page.screenshot({ path: 'screenshots/cal-repro-' + (base.startsWith('https') ? 'https' : 'http') + '.png' });
  await browser.close();
}
