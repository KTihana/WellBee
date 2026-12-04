// Headless e2e for the lock flow: create PIN -> reload -> wrong PINs (backoff) -> unlock. Screenshots to screenshots/.
// Usage: node scripts/e2e-lock.mjs [baseUrl]   (default https://localhost:3443)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'https://localhost:3443';
const tag = process.env.TAG ?? 'm';
mkdirSync('screenshots', { recursive: true });
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const out = [];
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: Number(process.env.W) || 390, height: Number(process.env.H) || 844 } });
const page = await ctx.newPage();
const shot = async (name) => { const p = `screenshots/${name}-${tag}-${stamp()}.png`; await page.screenshot({ path: p, fullPage: true }); out.push(p); };
const type = async (pin) => { for (const d of pin) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

await page.goto(base);
await page.waitForSelector('[data-testid=create-pin]');
await shot('lock-create');
await type('482913');
await page.waitForSelector('text=/Repeat your PIN/');
await type('482913');
await page.waitForSelector('.shell', { timeout: 15000 });
assert(true, 'PIN created, app unlocked');
await shot('lock-unlocked');

await page.reload();
await page.waitForSelector('[data-testid=unlock]');
assert(true, 'reload locks the app (DEK only in memory)');
for (let i = 0; i < 2; i++) { await type('111111'); await page.waitForSelector('[data-testid=lock-error]:has-text("Wrong")'); }
await shot('lock-wrong');
await type('111111');
await page.waitForFunction(() => /Too many attempts/.test(document.querySelector('[data-testid=lock-error]')?.textContent ?? ''));
assert(true, 'backoff after 3 wrong attempts');
await shot('lock-backoff');
const disabled = await page.locator('.keypad__key--ok').isDisabled();
assert(disabled, 'keypad disabled during backoff');
await page.waitForTimeout(6000);
await type('482913');
const later = page.locator('[data-testid=setup-later]'); // a fresh profile opens the set-up questions first
if (await later.waitFor({ timeout: 4000 }).then(() => true, () => false)) await later.click();
await page.waitForSelector('.shell', { timeout: 15000 });
assert(true, 'correct PIN unlocks after backoff');
await browser.close();
console.log(out.join('\n'));
