// Headless check that a reminder fires once, at the right time (fake clock, notifications granted, Notification recorded).
// Run: node scripts/shots/reminders-fire.mjs   (dev server on localhost:3000). Throws on failure.
import { chromium } from 'playwright';
const PIN = '246810';
// advance the fake clock one minute at a time (the runner's ticks are async); a key press per minute keeps the auto-lock away
const minutes = async (page, n) => { for (let i = 0; i < n; i++) { await page.keyboard.press('Shift'); await page.clock.runFor(60_000); await page.waitForTimeout(250); } };
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok', m); };
const browser = await chromium.launch({ headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: 'http://localhost:3000' });
  await ctx.grantPermissions(['notifications'], { origin: 'http://localhost:3000' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (/reminders/.test(m.text())) console.log('PAGE', m.text()); });
  await page.addInitScript(() => {
    window.__notes = [];
    const Orig = window.Notification;
    // headless Chromium reports 'denied' even when the context grants it (the Permissions API says granted), so report what the real API would
    window.Notification = class extends Orig { static get permission() { return 'granted'; } constructor(t, o) { super(t, o); window.__notes.push({ title: t, body: o?.body, tag: o?.tag }); } };
  });
  const today = new Date(); today.setHours(17, 45, 0, 0);
  await page.clock.install({ time: today });
  await page.goto('http://localhost:3000/#/calendar', { waitUntil: 'networkidle' });
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await pin(); await page.waitForTimeout(200); await pin(); }
  await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.clock.resume?.();
  await page.locator('[data-testid=cal-add]').click();
  await page.locator('[data-testid=cal-title]').fill('Evening walk');
  await page.locator('[data-testid=cal-more]').click();
  await page.locator('[data-testid=time-evening]').click();
  await page.locator('[data-testid=remind-switch]').click();
  await page.locator('[data-testid=remind-10]').click();
  ok((await page.locator('[data-testid=remind-note]').count()) === 0, 'permission granted, no warning line');
  await page.locator('[data-testid=cal-save]').click(); await page.waitForTimeout(500);
  await minutes(page, 3); // 17:48: before 17:50
  ok((await page.evaluate(() => window.__notes.length)) === 0, 'nothing before the reminder time');
  await minutes(page, 2); // 17:50
  await page.waitForTimeout(300);
  const notes = await page.evaluate(() => window.__notes);
  ok(notes.length === 1 && notes[0].title === 'Evening walk' && /^In 10 min · 18:00 · /.test(notes[0].body), 'fires once at 17:50: ' + JSON.stringify(notes));
  ok(notes[0].tag.includes('@'), 'tag = occurrence key');
  ok(await page.locator('.toast, [role=status]').filter({ hasText: 'Evening walk' }).count() > 0, 'in-app toast');
  await minutes(page, 10);
  ok((await page.evaluate(() => window.__notes.length)) === 1, 'never fires twice');
} finally { await browser.close(); }
