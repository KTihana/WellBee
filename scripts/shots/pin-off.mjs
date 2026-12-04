// "Ask for PIN" switch e2e in WebKit (Safari engine), SYNTHETIC DNA fixture only. HEADLESS ONLY. Needs the dev server on https://localhost:3443.
// Usage: node scripts/shots/pin-off.mjs [phone|desktop] [light|night]
import { webkit } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import markers from '../../src/data/dna/markers.json' with { type: 'json' };
import { demoGenotypeRows } from '../../src/features/dna/demo.ts';
import { toMyHeritage } from '../../src/lib/dna/testFixtures.ts';

const [form = 'phone', theme = 'light'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const FILE = path.join(os.tmpdir(), 'wellbee-synthetic-dna.csv');
await writeFile(FILE, toMyHeritage(demoGenotypeRows(markers.markers)));
let failed = 0;
const check = (name, ok) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');

const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const PIN = '246810', NEW = '135792';
const pin = async (p) => { for (const d of p) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
const go = (hash) => page.goto(`https://localhost:3443/${q}#${hash}`, { waitUntil: 'networkidle' });
const nav = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(600); };
const shot = async (name) => { await page.waitForTimeout(300); const f = path.join(OUT, `pinoff-${name}-${form}-${theme}-${ts()}.png`); await page.screenshot({ path: f, fullPage: name.startsWith('settings') }); console.log(f); };
const shell = () => page.locator('.shell').waitFor({ timeout: 20000 });
const has = (sel, ms = 2500) => page.locator(sel).waitFor({ timeout: ms }).then(() => true, () => false);

await go('/settings/settings');
await page.locator('[data-testid=create-pin]').waitFor();
await pin(PIN); await page.waitForTimeout(150); await pin(PIN);
await page.locator('.lock').waitFor({ state: 'detached', timeout: 30000 });
if (await has('[data-testid=setup-later]', 4000)) await page.locator('[data-testid=setup-later]').click();
await nav('/settings/settings');
await page.locator('[data-testid=water-goal-plus]').click({ timeout: 8000 }).catch(async (e) => { console.log(page.url(), (await page.evaluate(() => document.body.innerText)).slice(0, 300)); throw e; }); // data to keep: water goal (stored encrypted)
const goal = await page.locator('[data-testid=water-goal]').textContent();
check('Ask for PIN switch is on by default', (await page.locator('[data-testid=ask-pin]').getAttribute('aria-checked')) === 'true');
await shot('settings-on');

await page.locator('[data-testid=ask-pin]').click();
await page.locator('[data-testid=pin-protect]').waitFor();
await shot('turnoff-sheet');
await pin('111111');
check('wrong PIN keeps the sheet open', await has('[data-testid=pin-protect]', 1500));
await pin(PIN);
await page.locator('[data-testid=pin-protect]').waitFor({ state: 'detached' });
check('switch is off after the PIN', (await page.locator('[data-testid=ask-pin]').getAttribute('aria-checked')) === 'false');
await shot('settings-off');

await page.reload({ waitUntil: 'networkidle' });
check('reload opens directly, no PIN screen', await has('.shell', 15000) && !(await has('[data-testid=unlock]', 500)));
check('data intact after reload', (await page.locator('[data-testid=water-goal]').textContent()) === goal);

await nav('/dna');
await page.locator('[data-testid=dna-import-input]').setInputFiles(FILE);
check('DNA import shows no PIN prompt', !(await has('[data-testid=pin-protect]', 1500)));
check('DNA import done', await has('[data-testid=dna-import-done]', 20000));
await shot('dna-imported');

await nav('/settings/settings');
await page.locator('[data-testid=ask-pin]').click();
await page.locator('[data-testid=pin-setup]').waitFor();
await shot('turnon-sheet');
await pin(NEW); await page.waitForTimeout(150); await pin(NEW);
await page.locator('[data-testid=pin-setup]').waitFor({ state: 'detached' });
check('switch is on again', (await page.locator('[data-testid=ask-pin]').getAttribute('aria-checked')) === 'true');
await page.reload({ waitUntil: 'networkidle' });
check('reload asks for the PIN', await has('[data-testid=unlock]', 15000));
await shot('locked');
await pin(PIN);
check('old PIN no longer works', await has('[data-testid=lock-error]:has-text("Wrong")', 5000));
await page.waitForTimeout(100);
await pin(NEW);
await shell();
await nav('/settings/settings');
check('new PIN unlocks, data intact', (await page.locator('[data-testid=water-goal]').textContent()) === goal);
check('no page errors', errors.length === 0);
if (errors.length) console.log(errors.join('\n'));
await browser.close();
process.exit(failed ? 1 : 0);
