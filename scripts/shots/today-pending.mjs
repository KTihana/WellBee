// Today in real mode (the "ready to add" card shows) and in Sample data mode (it must not). WebKit phone 390x844 light, headless.
import { webkit } from 'playwright';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PIN = '246810';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const browser = await webkit.launch({ headless: true });
for (const sample of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  if (sample) await ctx.addInitScript(() => { try { sessionStorage.setItem('wellbee.sample', '1'); } catch { /* */ } });
  const page = await ctx.newPage();
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto('http://localhost:3000/#/', { waitUntil: 'load' });
  if (!sample) {
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 8000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  } else await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 });
  await page.waitForTimeout(2500);
  const n = await page.locator('[data-testid=pending-card]').count();
  ok(sample ? n === 0 : n === 1, `${sample ? 'sample' : 'real'} mode: pending card ${n ? 'shown' : 'hidden'}`);
  await page.screenshot({ path: `screenshots/today-pending-${sample ? 'sample' : 'real'}-webkit-phone-light-${stamp}.png` });
  console.log(`screenshots/today-pending-${sample ? 'sample' : 'real'}-webkit-phone-light-${stamp}.png`);
  await ctx.close();
}
await browser.close();
process.exit(fails ? 1 : 0);
