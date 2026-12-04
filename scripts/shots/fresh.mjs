// Screenshots (headless WebKit) of the Backup card and the Start fresh sheet: phone light, phone mono, desktop. Fresh profile each run.
import { webkit } from 'playwright';
const base = process.argv[2] ?? 'https://localhost:3443';
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const browser = await webkit.launch({ headless: true });
for (const [name, w, h, theme] of [['phone-light', 390, 844, 'light'], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, 'light']]) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const type = async (pin) => { for (const d of pin) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(base); await page.waitForSelector('[data-testid=create-pin]');
  await type('482913'); await page.waitForSelector('text=/Repeat your PIN/'); await type('482913');
  await page.waitForSelector('[data-testid=setup], .shell', { timeout: 15000 });
  await page.evaluate(async (th) => {
    const { repos } = await import('/src/lib/db/repos.ts');
    await repos.profile.setMain({ goals: [], allergies: [], pregnancyMode: 'off', asked: {}, equipment: [], setupDoneAt: new Date().toISOString() });
    (await import('/src/store/settings.ts')).useSettings.getState().setTheme(th);
  }, theme);
  await page.reload(); await page.waitForSelector('[data-testid=unlock]'); await type('482913');
  await page.waitForSelector('.shell', { timeout: 15000 });
  await page.goto(base + '/#/settings/settings'); await page.waitForSelector('#backup');
  await page.waitForTimeout(500);
  await page.locator('#backup').scrollIntoViewIfNeeded();
  const p1 = `screenshots/backup-card-${name}-${stamp()}.png`;
  await page.locator('#backup').screenshot({ path: p1 }); console.log(p1);
  await page.click('[data-testid=fresh-open]'); await page.waitForSelector('[data-testid=restart-sheet] .sheet__body'); await page.waitForTimeout(300);
  const p2 = `screenshots/fresh-sheet-${name}-${stamp()}.png`;
  await page.screenshot({ path: p2 }); console.log(p2);
  await ctx.close();
}
await browser.close();
