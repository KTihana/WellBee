// Headless e2e for "Start fresh, keep DNA" on its own fresh browser profile (never touches real data).
// Usage: node scripts/e2e-fresh.mjs [baseUrl] [webkit|chromium]   (default https://localhost:3443, webkit)
import { webkit, chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'https://localhost:3443';
const engine = process.argv[3] ?? 'webkit';
mkdirSync('screenshots', { recursive: true });
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const browser = await (engine === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const type = async (pin) => { for (const d of pin) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const PIN = '482913';
const shot = async (name) => { const p = `screenshots/${name}-${engine}-${stamp()}.png`; await page.screenshot({ path: p, fullPage: true }); console.log(p); };

await page.goto(base);
await page.waitForSelector('[data-testid=create-pin]');
await type(PIN); await page.waitForSelector('text=/Repeat your PIN/'); await type(PIN);
await page.waitForSelector('[data-testid=setup], .shell', { timeout: 15000 });

// seed: a finished profile, some data, DNA with its blob
await page.evaluate(async () => {
  const { repos } = await import('/src/lib/db/repos.ts');
  const { blobs } = await import('/src/lib/db/blobs.ts');
  const blobId = await blobs.put(new Uint8Array([1, 2, 3, 4, 5]));
  await repos.dnaGenotypes.setMain({ packing: 'wb-genotypes-v1', snpCount: 5, source: 'import', blobId });
  await repos.profile.setMain({ goals: ['sleep'], heightCm: 168, allergies: [], pregnancyMode: 'off', asked: {}, equipment: [], setupDoneAt: new Date().toISOString() });
  await repos.waterLog.put({ date: '2026-11-09', ml: 250 });
  await repos.labs.put({ id: 'lab1' });
  await repos.recipes.put({ id: 'r1', name: 'Soup' });
});
await page.waitForTimeout(300);
await page.reload(); await page.waitForSelector('[data-testid=unlock]'); await type(PIN);
await page.waitForSelector('.shell', { timeout: 15000 });
await page.goto(base + '/#/settings/settings');
await page.waitForSelector('[data-testid=fresh-open]');
await shot('fresh-card');
await page.click('[data-testid=fresh-open]');
await page.waitForSelector('[data-testid=restart-sheet] .sheet__body');
await shot('fresh-sheet');
const hold = page.locator('[data-testid=restart-hold]');
const box = await hold.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.waitForSelector('[data-testid=setup]', { timeout: 15000 });
await page.mouse.up();
assert(true, 'setup shows after Start fresh');

const counts = () => page.evaluate(async () => {
  const { repos } = await import('/src/lib/db/repos.ts');
  const { blobs } = await import('/src/lib/db/blobs.ts');
  const g = await repos.dnaGenotypes.getMain();
  return { water: (await repos.waterLog.all()).length, labs: (await repos.labs.all()).length, recipes: (await repos.recipes.all()).length,
    profile: !!(await repos.profile.getMain()), dna: !!g, dnaBytes: g ? (await blobs.get(g.blobId))?.length : 0 };
});
let c = await counts();
assert(c.water === 0 && c.labs === 0 && c.recipes === 0 && !c.profile, 'logs, labs, recipes and profile are gone');
assert(c.dna && c.dnaBytes === 5, 'DNA is still readable');
await page.reload(); await page.waitForSelector('[data-testid=unlock]'); await type(PIN);
await page.waitForSelector('[data-testid=setup]', { timeout: 15000 });
c = await counts();
assert(c.dna && c.dnaBytes === 5 && c.water === 0, 'same PIN unlocks after reload; DNA kept; setup asks again');
await shot('fresh-setup');
await browser.close();
