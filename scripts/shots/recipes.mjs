// E2E + screenshots for Nutrition > Recipes (Cook with what you have, All recipes, recipe view, New recipe, DNA flag line). HEADLESS only (Chromium and WebKit; phone 390x844 in Sunset, Lavender and Mono; desktop 1280x800).
// Shots: empty cook card, seeded cook card, recipe view, logged, new recipe form, pasted recipe, DNA flag line (synthetic ?dnaDemo=1 profile only).
// Usage: node scripts/shots/recipes.mjs [baseUrl] [--only=chromium|webkit] [--view=phone-light]   (dev server running; screenshots go to screenshots/recipes-*)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const VIEW = process.argv.find((a) => a.startsWith('--view='))?.slice(7);
const PIN = '246810';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = false;
let pending = [];
const fail = (m) => { pending.push(m); };
const flush = () => { for (const m of pending) { failed = true; console.error('FAIL', m); } pending = []; };
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return key(d); };

const VIEWS = [['phone-sunset', 390, 844, 'light'], ['phone-lavender', 390, 844, 'lavender'], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, 'light']].filter(([n]) => !VIEW || n === VIEW);
const SEED = [
  { name: 'Tofu', location: 'fridge', expiry: inDays(0), priceId: 'tofu_natural' },
  { name: 'Broccoli', location: 'fridge', expiry: inDays(5), priceId: 'broccoli' },
  { name: 'Carrots', location: 'fridge', expiry: inDays(12), priceId: 'carrot' },
  { name: 'Brown rice', location: 'pantry', expiry: inDays(150), priceId: 'brown_rice' },
  { name: 'Ginger', location: 'fridge', expiry: inDays(15), priceId: 'ginger_root' },
  { name: 'Onion', location: 'pantry', expiry: inDays(20), priceId: 'onion' },
  { name: 'Red lentils', location: 'pantry', expiry: inDays(300), priceId: 'lentils_red' },
  { name: 'Milk', location: 'fridge', expiry: inDays(3), priceId: 'milk_2_8' },
];

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== engName) continue;
  for (const [vname, w, h, theme] of VIEWS) {
    const tag = `${engName}/${vname}`;
    for (let attempt = 0; attempt < 3; attempt++) {
    pending = [];
    const browser = await engine.launch({ headless: true });
    const phone = w < 600;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: phone && engName === 'chromium' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const shot = async (name) => { const f = path.join(OUT, `recipes-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
    const sheetShot = async (name) => { const f = path.join(OUT, `recipes-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f }); console.log(f); };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    const go = async (hash) => { await page.evaluate(() => { location.hash = '#/calendar'; }); await page.waitForTimeout(250); await page.evaluate((x) => { location.hash = x; }, hash); await page.waitForTimeout(1000); };
    const closeSheet = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); };
    let last = 'start';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
      if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]');
      if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.waitForTimeout(1200);

      // 1. Empty Inventory: the cook card is calm, All recipes still lists the starters.
      last = 'empty';
      await go('#/nutrition/recipes');
      await page.locator('[data-testid=recipes]').waitFor();
      if (!(await page.locator('[data-testid=cook-none]').count())) fail(`${tag}: empty cook text missing`);
      const n = await page.locator('[data-testid=recipe-row]').count();
      if (n < 30) fail(`${tag}: expected 30+ starter recipes, got ${n}`);
      await shot('1-empty');

      // 2. Seeded Inventory: ready recipes first (use-soon tofu ahead), then ones needing 1-2 buys.
      last = 'seed';
      await page.evaluate(async (items) => {
        const { logService } = await import('/src/lib/log/index.ts');
        for (const i of items) await logService('inventory').create({ kind: 'food', prices: [], quantity: 1, unit: 'pcs', ...i });
      }, SEED);
      await go('#/nutrition/recipes');
      await page.locator('[data-testid=cook-ready]').first().waitFor();
      const readyFirst = await page.locator('[data-testid=cook-ready]').first().innerText();
      if (!/Tofu veggie stir-fry|Tofu/.test(readyFirst)) fail(`${tag}: use-soon tofu recipe not first: ${readyFirst}`);
      if (!/Use soon/.test(readyFirst)) fail(`${tag}: use-soon badge missing`);
      if (!(await page.locator('[data-testid=cook-almost]').count())) fail(`${tag}: no 'needs 1-2 buys' recipes`);
      await shot('2-cook');

      // 3. One-tap Add to list for a recipe that needs one thing.
      last = 'add-list';
      const almost = page.locator('[data-testid=cook-almost]', { hasText: /Red lentil soup/ });
      if (await almost.count()) {
        await almost.locator('[data-testid=cook-add]').click();
        await page.waitForTimeout(500);
        if (!/added to the list/.test(await page.locator('body').innerText())) fail(`${tag}: no 'added to the list' toast`);
      } else console.log(`${tag}: (lentil soup not in the almost list)`);

      // 4. Recipe view: have / need marks, steps, Log to Diary with 2 portions, favourite.
      last = 'view';
      await page.locator('[data-testid=cook-ready]', { hasText: /Tofu veggie stir-fry/ }).locator('.inv-row__main').click();
      await page.locator('[data-testid=recipe-sheet][open]').waitFor();
      await page.waitForTimeout(500);
      const ings = await page.locator('[data-testid=rec-ing]').evaluateAll((els) => els.map((e) => [e.textContent, e.getAttribute('data-have')]));
      if (!ings.some(([t, h]) => /Tofu/.test(t) && h === 'yes')) fail(`${tag}: tofu not marked at home`);
      if (!(await page.locator('[data-testid=rec-steps] li').count())) fail(`${tag}: steps missing`);
      if (!/kcal/.test(await page.locator('[data-testid=rec-meta]').innerText())) fail(`${tag}: kcal per serving missing`);
      await page.locator('[data-testid=rec-fav]').click();
      await page.locator('[data-testid=rec-plus]').click();
      await sheetShot('3-recipe-view');
      await page.locator('[data-testid=rec-log]').click();
      await page.waitForTimeout(600);
      if (await page.locator('[data-testid=recipe-sheet][open]').count()) fail(`${tag}: sheet stayed open after logging`);
      await go('#/nutrition/diary');
      if (!/Tofu veggie stir-fry/.test(await page.locator('[data-testid=meals]').innerText())) fail(`${tag}: recipe not in the Diary`);
      await shot('4-diary-logged');
      await go('#/nutrition/recipes');
      if (!(await page.locator('[data-testid=recipe-row] .rec-star').count())) fail(`${tag}: favourite star missing`);

      // 5. New recipe: food search + grams, live kcal / protein, paste, save.
      last = 'new';
      await page.locator('[data-testid=rec-new]').click();
      await page.locator('[data-testid=recipe-form][open]').waitFor();
      await page.locator('[data-testid=rec-name]').fill('My oat bowl');
      await page.locator('[data-testid=form-search]').fill('rolled oats');
      await page.locator('[data-testid=form-hit]').first().waitFor({ timeout: 8000 });
      await page.locator('[data-testid=form-hit]').first().click();
      await page.locator('[data-testid=form-grams]').first().fill('60');
      await page.locator('[data-testid=form-search]').fill('banana');
      await page.locator('[data-testid=form-hit]').first().waitFor({ timeout: 8000 });
      await page.locator('[data-testid=form-hit]').first().click();
      await page.waitForTimeout(300);
      const per = await page.locator('[data-testid=form-per]').innerText();
      if (!/\d+ kcal/.test(per)) fail(`${tag}: live kcal missing: ${per}`);
      // paste (a cookbook page: US cups / tbsp, fractions, "a can of", ranges): grams come from sensible densities
      if (!(await page.locator('[data-testid=form-paste]').count())) await page.locator('[data-testid=form-paste-toggle]').click();
      await page.locator('[data-testid=form-paste]').fill('Quick lentil bowl\nMakes 2 servings\nIngredients\nFor the bowl:\n1 1/2 cups rolled oats\n2 Tbsp. ground flaxseed\n1 (15-ounce) can black beans, drained\n2-3 cloves garlic\n1 zzyzx herb\nDirections\n1. Cook everything gently.\n2. Eat warm.');
      await page.locator('[data-testid=form-paste-go]').click();
      await page.waitForTimeout(1800);
      const rows = await page.locator('[data-testid=form-ing]').evaluateAll((els) => els.map((e) => [e.querySelector('.inv-row__name')?.textContent, e.querySelector('input')?.value]));
      const gOf = (re) => Number(rows.find(([n]) => re.test(n ?? ''))?.[1]);
      if (!(gOf(/rolled oats/i) >= 120 && gOf(/rolled oats/i) <= 150)) fail(`${tag}: 1.5 cups of oats should be about 135 g, got ${gOf(/rolled oats/i)} (${JSON.stringify(rows)})`);
      if (!(gOf(/black beans/i) >= 420 && gOf(/black beans/i) <= 430)) fail(`${tag}: a 15 oz can should be about 425 g, got ${gOf(/black beans/i)}`);
      if (!(gOf(/garlic/i) >= 9 && gOf(/garlic/i) <= 11)) fail(`${tag}: 2-3 cloves should be about 10 g, got ${gOf(/garlic/i)}`);
      if ((await page.locator('[data-testid=form-todo-find]').count()) !== 1) fail(`${tag}: expected one unmatched ingredient to fix`);
      await sheetShot('5-new-recipe');
      // one-tap search fix for the unmatched one
      await page.locator('[data-testid=form-todo-find]').click();
      await page.locator('[data-testid=form-search]').fill('parsley');
      await page.locator('[data-testid=form-hit]').first().waitFor({ timeout: 8000 });
      await page.locator('[data-testid=form-hit]').first().click();
      await page.waitForTimeout(300);
      if (await page.locator('[data-testid=form-todo-find]').count()) fail(`${tag}: unmatched ingredient was not replaced by the search fix`);
      await page.locator('[data-testid=form-save]').click();
      await page.locator('[data-testid=recipe-sheet][open]').waitFor({ timeout: 5000 });
      await page.waitForTimeout(500);
      await closeSheet();
      if (!/My oat bowl/.test(await page.locator('[data-testid=all-recipes]').innerText())) fail(`${tag}: own recipe not listed`);
      await shot('6-all-recipes');

      // 5b. Filters: Whole-food plant-based and Mine; edit a copy of a starter; search finds a recipe.
      last = 'filters';
      const total = await page.locator('[data-testid=recipe-row]').count();
      await page.locator('[data-testid=rf-whole]').click(); await page.waitForTimeout(300);
      const wf = await page.locator('[data-testid=recipe-row]').count();
      if (!(wf >= 15 && wf < total)) fail(`${tag}: whole-food filter shows ${wf} of ${total}`);
      await shot('6b-filter-whole');
      await page.locator('[data-testid=rf-mine]').click(); await page.waitForTimeout(300);
      if ((await page.locator('[data-testid=recipe-row]').count()) !== 1) fail(`${tag}: Mine should list only my recipe`);
      await page.locator('[data-testid=rf-all]').click(); await page.waitForTimeout(300);
      await page.locator('[data-testid=recipe-row]', { hasText: 'Berry flax breakfast bowl' }).locator('.inv-row__main').click();
      await page.locator('[data-testid=recipe-sheet][open]').waitFor();
      if (!(await page.locator('[data-testid=rec-wf]').count()) || (await page.locator('.rec-group').count()) < 4) fail(`${tag}: whole-food tag or group chips missing`);
      await sheetShot('6c-groups');
      await page.getByText('More', { exact: true }).last().click();
      await page.locator('[data-testid=rec-copy]').click();
      await page.locator('[data-testid=recipe-form][open]').waitFor();
      await page.locator('[data-testid=rec-name]').fill('Berry flax bowl (mine)');
      await page.locator('[data-testid=form-save]').click();
      await page.locator('[data-testid=recipe-sheet][open]').waitFor({ timeout: 5000 });
      await closeSheet();
      await page.locator('[data-testid=rf-mine]').click(); await page.waitForTimeout(300);
      if ((await page.locator('[data-testid=recipe-row]').count()) !== 2) fail(`${tag}: the copy was not saved as my recipe`);
      await page.locator('[data-testid=rf-all]').click();
      await page.locator('button[aria-label^="Search"]:visible').first().click();
      await page.locator('[role=combobox]').fill('lentil dahl');
      await page.waitForTimeout(1200);
      if (!/Carrot ginger red dahl/.test(await page.locator('[role=listbox]').innerText().catch(() => ''))) fail(`${tag}: search does not find the recipe`);
      await page.locator('[role=option]', { hasText: 'Carrot ginger red dahl' }).first().click().catch(() => undefined);
      await page.waitForTimeout(800);
      if (!(await page.locator('[data-testid=recipe-sheet][open]').count())) fail(`${tag}: search result did not open the recipe`);
      await closeSheet();

      // 6. DNA flag line (synthetic demo profile): own recipe with spinach (the demo profile watches oxalate) and an Inventory item with spinach.
      last = 'dna';
      await go('#/nutrition/recipes?dnaDemo=1');
      await page.locator('[data-testid=rec-new]').click();
      await page.locator('[data-testid=rec-name]').fill('Spinach scramble');
      await page.locator('[data-testid=form-search]').fill('spinach');
      await page.locator('[data-testid=form-hit]').first().waitFor({ timeout: 8000 });
      await page.locator('[data-testid=form-hit]').first().click();
      await page.locator('[data-testid=form-save]').click();
      await page.locator('[data-testid=recipe-sheet][open]').waitFor({ timeout: 5000 });
      await page.waitForTimeout(1500);
      const flag = await page.locator('[data-testid=recipe-sheet] [data-testid=dna-flag]').count();
      if (!flag) fail(`${tag}: no oxalate flag on a user recipe with spinach (synthetic demo profile)`);
      else { await page.locator('[data-testid=dna-flag-why]').click(); await sheetShot('7-dna-flag'); }
      await closeSheet();
      await go('#/nutrition/inventory?dnaDemo=1');
      await page.locator('[data-testid=inv-input]').fill('Spinach'); await page.locator('[data-testid=inv-add-btn]').click();
      await page.waitForTimeout(1500);
      if (!(await page.locator('[data-testid=inv-dna-flag]').count())) fail(`${tag}: no oxalate flag on the Spinach item`);
      else await shot('8-inventory-flag');
      if (errs.length) fail(`${tag} page errors: ${errs.join(' | ')}`);
      console.log(tag, 'done');
    } catch (e) { fail(`${tag}: threw at "${last}": ${String(e).split('\n')[0]}`); await shot(`fail-${last}`).catch(() => undefined); }
    const reloaded = pending.length > 0 && attempt < 2 && (await page.locator('.keypad').isVisible().catch(() => false));
    await browser.close();
    if (reloaded) { console.log(`${tag}: the dev server reloaded the app mid-run (locked); retrying`); continue; }
    flush();
    break;
    }
  }
}
process.exit(failed ? 1 : 0);
