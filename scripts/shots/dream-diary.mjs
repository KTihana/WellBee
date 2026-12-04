// Dream diary journal page shots. HEADLESS ONLY. Usage: node scripts/shots/dream-diary.mjs [phone|desktop] [light|night|mono] [page|edit|add|empty|hr] [full]
// Seeds 4 dreams over different nights (long, short, dictated-style, tagged) unless stage=empty. Saves screenshots/dream-<form>-<theme>-<stage>.png
import { chromium, webkit } from 'playwright';
const WK = process.env.BROWSER === 'webkit'; // BROWSER=webkit: the same shots in Safari's engine
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', stage = 'page'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const browser = await (WK ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), stage === 'hr' ? 'hr' : 'en');
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'lavender' ? '?theme=lavender' : theme === 'mono' ? '?theme=mono' : '?theme=light';
await page.goto(`http://localhost:3000/${q}#/sleep`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
if (stage !== 'empty') {
  await page.evaluate(async ([same, none, long, paras]) => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const today = dayKey();
    for (const [i, bed, wake, quality] of [[0, '23:10', '07:00', 4], [-1, '23:40', '06:35', 3], [-3, '22:50', '07:20', 5]]) {
      await logService('sleepLog').create({ date: addDays(today, i), bedTime: bed, wakeTime: wake, quality, disturbances: [] });
    }
    const d = (n, x) => logService('dreams').create({ date: addDays(today, n), lucid: false, tags: [], ...x });
    await d(-5, { title: 'Grandmother\'s kitchen', text: 'Standing in the kitchen at my grandmother\'s house, but the windows looked out on the sea. The table was set for many people and nobody came. I waited a long time listening to the waves, and a clock somewhere kept chiming the wrong hour. Then the floor turned slowly into sand and I took my shoes off and walked toward the water, which was warm and very clear and full of small silver fish.', tags: ['sea', 'water'], vividness: 3 });
    await d(-3, { text: 'so i was in a shop and the shop was a boat um and the cashier was my cousin and she kept saying we are closing but there were no walls', tags: ['water'] });
    await d(-2, { title: 'The long staircase', text: 'A staircase with no end, every landing had a different smell.', tags: ['water', 'restless'], vividness: 2 });
    await d(-1, { title: 'Old school hallway', text: 'Back in my old school but the hallway kept getting longer. I was late for something and everyone knew where to go except me. Found a door at the end that smelled like rain.', tags: ['restless', 'school'], vividness: 2 });
    if (!none) await d(0, { title: long ? 'Flying over a flooded city while my grandmother waved from the roof' : 'Flying over a flooded city', text: paras ? Array.from({ length: paras }, (_, i) => `Part ${i + 1}. Rooftops under water, warm light everywhere. I could steer just by leaning and wasn\'t scared at all. Someone waved from a window but I couldn\'t see the face.`).join('\n\n') + ' Woke up smiling.' : 'Rooftops under water, warm light everywhere. I could steer just by leaning and wasn\'t scared at all. Someone waved from a window but I couldn\'t see the face. Woke up smiling.', lucid: true, tags: ['vivid', 'calm', 'water'], vividness: 4 });
    if (same && !none) await d(0, { text: 'a second dream the same night', tags: [] });
  }, [process.argv.includes('same'), process.argv.includes('none'), process.argv.includes('longtitle'), process.argv.includes('long') ? Number(process.env.PARAS ?? 7) : 0]);
  await page.evaluate((h) => { location.hash = h; }, stage === 'sleep' ? '#/sleep' : '#/sleep/dreams');
} else await page.evaluate(() => { location.hash = '#/sleep/dreams'; });
await page.waitForTimeout(900);
const base = `dream${WK ? '-wk' : ''}-${form}-${theme}-${stage}${process.argv.includes('none') ? '-none' : ''}${process.argv.includes('longtitle') ? '-longtitle' : ''}`;
if (stage === 'edit') { await page.locator('[data-testid=dream-text]').last().click(); await page.waitForTimeout(500); }
if (stage === 'index') { await page.locator('[data-testid=dream-all-pages]').click(); await page.waitForTimeout(500); }
if (stage === 'mic') { await page.locator('[data-testid=dream-diary-mic]').click(); await page.waitForTimeout(900); }
if (stage === 'card') { await page.evaluate(() => { location.hash = '#/sleep'; }); await page.waitForTimeout(900); await page.locator('[data-testid=sleep-dream]').screenshot({ path: path.join(OUT, `${base}.png`) }); console.log(path.join(OUT, `${base}.png`)); await browser.close(); process.exit(0); }
if (stage === 'top') { const b = await page.locator('.journal').boundingBox(); await page.screenshot({ path: path.join(OUT, `${base}.png`), clip: { x: b.x - 10, y: b.y - 30, width: b.width + 90, height: 160 } }); console.log(path.join(OUT, `${base}.png`)); await browser.close(); process.exit(0); }
await page.screenshot({ path: path.join(OUT, `${base}.png`), fullPage: process.argv.includes('full') });
console.log(path.join(OUT, `${base}.png`));
await browser.close();
