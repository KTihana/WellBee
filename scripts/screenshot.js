// Headless full-page screenshot of the WellBee dev server.
// Usage: node scripts/screenshot.js [path] [name] [width] [height]
//   Paths are app routes (HashRouter), e.g. /calendar is opened as /#/calendar.
//   Dev URL params work in the path: "/?theme=mono", "/?phase=luteal". SHOT_LOCK=1 skips unlocking (lock screen shot). SHOT_VIEWPORT=1 captures only the viewport (fixed bars render true), SHOT_SCRIPT=file.mjs runs extra steps. Setup: path /setup?step=2. Size args: width height.
//   SHOT_STEPS='[{"click":"sel"},{"fill":["sel","text"]},{"press":"Control+k"},{"wait":300}]' runs UI steps after unlock (e.g. open search, type).
//   SHOT_LANG=hr starts the app in Croatian. SHOT_CLOCK=2026-11-15T10:00:00 fakes today's date.
//   Use `npm run screenshot -- /path name --phone` (note the --) or `npm run screenshot --phone`; both work.
//   Flags (anywhere in args): --phone = 390x844 viewport; --mono = black & white theme (?theme=mono); --lavender = Lavender theme (?theme=lavender); --meadow = Meadow theme (?theme=meadow); (--night was removed with the dark theme; it is now an alias of --mono);
//   --webkit = render in WebKit (Safari's engine) instead of Chromium; the file name gets a -webkit suffix. One-time setup: npx playwright install webkit.
//   path defaults to "/", name defaults to "home".
// Saves to screenshots/<name>-<YYYYMMDD-HHMMSS>.png and prints the absolute path.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'screenshots');
const BASE_URL = 'http://localhost:3000';

// Accept "/x", "#/x" or "/#/x" (hash URLs used to be double-prefixed to /#/#/x, which fell through to Today).
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
// npm swallows flags: `npm run screenshot --phone` arrives as env npm_config_phone; `npm run screenshot -- /x name --phone` arrives as argv. Both work.
const phone = flags.includes('--phone') || process.env.npm_config_phone === 'true';
const mono = flags.includes('--mono') || flags.includes('--night') || process.env.npm_config_mono === 'true' || process.env.npm_config_night === 'true'; // --night: old dark theme, now an alias of --mono
const lavender = flags.includes('--lavender') || process.env.npm_config_lavender === 'true';
const meadow = flags.includes('--meadow') || process.env.npm_config_meadow === 'true';
const useWebkit = flags.includes('--webkit') || process.env.npm_config_webkit === 'true';
let rawPath = args[0] ?? '/';
if (mono) rawPath += (rawPath.includes('?') ? '&' : '?') + 'theme=mono';
else if (lavender) rawPath += (rawPath.includes('?') ? '&' : '?') + 'theme=lavender';
else if (meadow) rawPath += (rawPath.includes('?') ? '&' : '?') + 'theme=meadow';
const pagePath = '/' + rawPath.replace(/^\/?#?\/?/, '');
const name = (args[1] ?? 'home').trim().replace(/\s+/g, '-') + (useWebkit ? '-webkit' : ''); // never put spaces in filenames
const width = Number(args[2]) || (phone ? 390 : 1280);
const height = Number(args[3]) || (phone ? 844 : 800);

function timestamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-` +
    `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// The app is behind a PIN lock. The browser context is fresh (empty IndexedDB), so this creates a throwaway
// test PIN once; if a lock record already exists (not the case in a fresh context) it enters the same PIN.
const TEST_PIN = '246810';
async function enterPin(page) {
  for (const d of TEST_PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click();
  await page.locator('.keypad__key--ok').click();
}
async function passLock(page) {
  const create = page.locator('[data-testid=create-pin]');
  const unlock = page.locator('[data-testid=unlock]');
  await Promise.race([create.waitFor({ timeout: 3000 }), unlock.waitFor({ timeout: 3000 })]).catch(() => {});
  if (await create.isVisible()) { await enterPin(page); await page.waitForTimeout(150); await enterPin(page); }
  else if (await unlock.isVisible()) await enterPin(page);
  else return; // no lock (e.g. dev on plain http)
  await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
  await page.waitForLoadState('networkidle');
  // First-launch setup appears after PIN creation; postpone it unless the shot is of /setup itself.
  if (!pagePath.startsWith('/setup')) {
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) { await later.click(); await page.waitForTimeout(300); }
  }
}

const browser = await (useWebkit ? webkit : chromium).launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width, height } });
  if (process.env.SHOT_LS) await page.addInitScript((kv) => { for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); }, JSON.parse(process.env.SHOT_LS)); // e.g. SHOT_LS='{"wellbee-dna-demo":"1"}' (synthetic DNA demo, dev only)
  if (process.env.SHOT_CLOCK) await page.clock.install({ time: new Date(process.env.SHOT_CLOCK) }); // e.g. SHOT_CLOCK=2026-11-15T10:00:00 (a Sunday): date-dependent cards
  if (process.env.SHOT_LANG) await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), process.env.SHOT_LANG);
  await page.goto(BASE_URL + '/#' + pagePath, { waitUntil: 'networkidle' });
  if (!process.env.SHOT_LOCK) await passLock(page); // SHOT_LOCK=1 captures the lock screen itself
  for (const st of JSON.parse(process.env.SHOT_STEPS ?? '[]')) {
    if (st.click) await page.locator(st.click).first().click();
    else if (st.fill) await page.locator(st.fill[0]).first().fill(st.fill[1]);
    else if (st.eval) console.log(await page.evaluate(st.eval));
    else if (st.reload) await page.reload({ waitUntil: 'networkidle' });
    else if (st.press) await page.keyboard.press(st.press);
    await page.waitForTimeout(st.wait ?? 400);
  }
  // SHOT_SCRIPT=path/to/module.mjs: default export async (page) => {...} runs after unlock (clicks, extra setup) before the shot.
  if (process.env.SHOT_SCRIPT) await (await import(path.resolve(process.env.SHOT_SCRIPT))).default(page);
  await page.waitForTimeout(300);
  await mkdir(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, `${name}-${timestamp()}.png`);
  await page.screenshot({ path: outFile, fullPage: !process.env.SHOT_VIEWPORT });
  console.log(outFile);
} finally {
  await browser.close();
}
