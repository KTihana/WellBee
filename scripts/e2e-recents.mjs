// E2E: recents in the Add food search. Foods logged on earlier days show first (ranked for the meal, with the last amount); one tap logs them with Undo;
// typing keeps matching recents above the catalogue. SHOTS=1 saves phone light + mono shots. WebKit + Chromium, headless.
// Usage: node scripts/e2e-recents.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
async function unlock(page) {
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.locator('.lock').waitFor({ timeout: 8000 }).catch(() => {});
  if (await page.locator('.lock').isVisible()) {
    const create = await page.locator('[data-testid=create-pin]').isVisible();
    await pin(); if (create) { await page.waitForTimeout(300); await pin(); }
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  }
}
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tomorrow = ymd(new Date(Date.now() + 86400000));
const foodRows = (page) => page.evaluate(async () => { const log = await import('/src/lib/log/index.ts'); return (await log.logService('foodLog').list()).filter((e) => !e.deletedAt); });

const ONLY = process.env.ONLY;
const yesterday = ymd(new Date(Date.now() - 86400000));
const seed = (page, list) => page.evaluate(async (l) => { const log = await import('/src/lib/log/index.ts'); for (const e of l) await log.logService('foodLog').create(e); }, list);
const base = { date: yesterday, time: '08:00', meal: 'breakfast', source: 'manual' };
for (const [engine, launcher, theme] of [['webkit', webkit, 'light'], ['chromium', chromium, 'light'], ['webkit', webkit, 'mono']].filter(([e]) => !ONLY || e === ONLY)) {
  const tag = `${engine}/${theme}`;
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => {
    if (!SHOTS) return;
    await mkdir('screenshots', { recursive: true });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `screenshots/${name}-${engine}-phone-${theme}-${stamp}.png` });
  };
  try {
    await page.goto(`${BASE}/#/nutrition?theme=${theme}`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(1000);
    await page.evaluate(() => { location.hash = '/nutrition'; }); await page.waitForTimeout(900);
    await seed(page, [
      { ...base, name: 'Oat porridge', foodRef: { kind: 'food', id: 'e2e-oats' }, grams: 40, kcal: 150, nutrients: { kcal: 150 } },
      { ...base, name: 'Porridge', foodRef: { kind: 'custom' }, grams: 0, kcal: 300, nutrients: { kcal: 300 }, quick: true },
      { ...base, name: 'Ate out', grams: 0, kcal: 600, nutrients: { kcal: 600 }, source: 'eating-out', eatingOut: { size: 'M', kcal: [500, 700], protein: [20, 30], carbs: [60, 80], fat: [20, 30] } },
      { ...base, name: 'Lunch soup', meal: 'lunch', foodRef: { kind: 'recipe', id: 'e2e-soup' }, grams: 300, servings: 1, kcal: 250, nutrients: { kcal: 250 } },
    ]);
    await page.waitForTimeout(500);
    const sheet = page.locator('[data-testid=add-food]');
    await page.locator('[data-testid=add-breakfast]').tap();
    await sheet.waitFor();
    const rows = page.locator('[data-testid=recent-row]');
    await rows.first().waitFor();
    const kinds = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-kind')));
    ok(['food', 'quick', 'out'].every((k) => kinds.includes(k)), `${tag}: foods, Just calories and ate out are all in recents (${kinds})`);
    ok(kinds.indexOf('recipe') === -1 || kinds.indexOf('recipe') > kinds.indexOf('food'), `${tag}: breakfast recents come before the lunch-only recipe`);
    const first = await rows.first().innerText();
    ok(first.includes('Oat porridge') || first.includes('Porridge') || first.includes('Ate out'), `${tag}: a breakfast recent is on top: ${first.replace(/\n/g, ' ')}`);
    const oat = rows.filter({ hasText: 'Oat porridge' });
    ok((await oat.innerText()).replace(/\u00a0/g, ' ').includes('40 g') && (await oat.innerText()).includes('150'), `${tag}: shows the last amount and kcal`);
    await shot('recents');
    // typing: the matching recent sits above catalogue results
    await page.locator('[data-testid=food-search]').fill('oat');
    await page.waitForTimeout(700);
    ok((await page.locator('[data-testid=food-results] button').first().getAttribute('data-testid')) === 'recent-row', `${tag}: while typing the matching recent is first`);
    ok(await rows.count() >= 1 && (await rows.first().innerText()).includes('Oat porridge'), `${tag}: it is the one that matches`);
    await shot('recents-typing');
    await page.locator('[data-testid=food-search]').fill('');
    await page.waitForTimeout(400);
    // one tap logs it with the last amount; Undo
    await oat.tap(); await page.waitForTimeout(700);
    let list = await foodRows(page);
    const today = ymd(new Date());
    const added = list.filter((e) => e.date === today && e.name === 'Oat porridge');
    ok(added.length === 1 && added[0].grams === 40 && added[0].meal === 'breakfast' && added[0].source === 'repeat', `${tag}: one tap logged it today in Breakfast with 40 g`);
    ok(await sheet.isHidden(), `${tag}: the sheet closed`);
    await page.locator('.snack__action').first().tap(); await page.waitForTimeout(700);
    list = await foodRows(page);
    ok(list.filter((e) => e.date === today).length === 0, `${tag}: Undo removes it`);
    // ate out follows the meal
    await page.locator('[data-testid=add-dinner]').tap(); await sheet.waitFor();
    await page.locator('[data-testid=recent-row][data-kind=out]').tap(); await page.waitForTimeout(700);
    list = await foodRows(page);
    ok(list.some((e) => e.date === today && e.source === 'eating-out' && e.meal === 'dinner'), `${tag}: an ate-out recent logs into Dinner`);
    // No match -> Add "<query>" yourself: saved as a food, logged with Undo, then found again in recents and search
    await page.locator('[data-testid=add-lunch]').tap(); await sheet.waitFor();
    await page.locator('[data-testid=food-search]').fill('zzqxv lentil bake'); await page.waitForTimeout(800);
    ok(await page.locator('[data-testid=no-match]').count() === 1 && /zzqxv lentil bake/.test(await page.locator('[data-testid=add-own]').innerText()), `${tag}: No match offers Add "<query>" yourself`);
    await page.locator('[data-testid=add-own]').tap();
    ok((await page.locator('[data-testid=own-name]').inputValue()) === 'zzqxv lentil bake', `${tag}: the name is prefilled from the search`);
    await page.locator('[data-testid=own-kcal]').fill('320'); await page.locator('[data-testid=own-add]').tap(); await page.waitForTimeout(900);
    list = await foodRows(page);
    const own = list.filter((e) => e.date === today && e.name === 'zzqxv lentil bake');
    ok(own.length === 1 && own[0].kcal === 320 && own[0].nutrients.carbs == null && own[0].foodRef?.id?.startsWith('bc-own-'), `${tag}: logged once with 320 kcal, carbs unknown (not 0)`);
    await page.locator('.snack__action').first().tap(); await page.waitForTimeout(700);
    ok((await foodRows(page)).filter((e) => e.name === 'zzqxv lentil bake' && e.date === today).length === 0, `${tag}: Undo removes it`);
    await page.locator('[data-testid=add-lunch]').tap(); await sheet.waitFor();
    await page.locator('[data-testid=food-search]').fill('zzqxv'); await page.waitForTimeout(900);
    ok(await page.locator('[data-testid=food-row]', { hasText: 'zzqxv lentil bake' }).count() === 1, `${tag}: the saved food is found by search`);
    await page.locator('[data-testid=food-search]').fill('qqqnomatch'); await page.waitForTimeout(600);
    await page.locator('[data-testid=just-calories]').tap();
    ok((await page.locator('[data-testid=quick-name]').inputValue()) === 'qqqnomatch', `${tag}: Just calories starts with the query as its name`);
    ok(errors.length === 0, `${tag}: no page errors ${errors.join('|')}`);
  } catch (e) { ok(false, `${tag}: ${e.message.split('\n').slice(0, 6).join(' | ')}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
