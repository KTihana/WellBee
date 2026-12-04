// Focus/tap ring check. Usage: node scripts/shots/focus-ring.mjs <label> (headless; chromium+webkit, phone light/mono, desktop).
// Taps a button, a pill sub-tab, a chip, segmented and an input; shoots pressed (mouse down) and after (mouse up), then a Tab-key keyboard focus shot.
import { chromium, webkit } from 'playwright';
const label = process.argv[2] ?? 'after';
const PIN = '246810';
const out = (n) => `/Volumes/KINGSTON/Projects/Tihana/WellBee/screenshots/focus-${label}-${n}.png`;
async function unlock(page) {
  const create = page.locator('[data-testid=create-pin]'), unl = page.locator('[data-testid=unlock]');
  await Promise.race([create.waitFor({ timeout: 3000 }), unl.waitFor({ timeout: 3000 })]).catch(() => {});
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  if (await create.isVisible()) { await enter(); await page.waitForTimeout(150); await enter(); } else if (await unl.isVisible()) await enter(); else return;
  await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
}
const cases = [
  ['chromium', 'phone', 390, 844, '', true], ['chromium', 'phone-mono', 390, 844, 'theme=mono', true],
  ['webkit', 'phone', 390, 844, '', true], ['webkit', 'desktop', 1280, 800, '', false], ['chromium', 'desktop', 1280, 800, '', false],
];
for (const [eng, name, w, h, q, touch] of cases) {
  const b = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:3000/${q ? '?' + q : ''}#/fitness/routine/new`, { waitUntil: 'networkidle' });
  await unlock(page);
  await page.waitForTimeout(600);
  const tag = `${eng}-${name}`;
  const pick = async (sel) => { const all = page.locator(sel); for (let i = 0; i < await all.count(); i++) if (await all.nth(i).isVisible()) return all.nth(i); return null; };
  const targets = { button: '.ui-btn', chip: '.ui-chip', seg: '.seg__btn', input: 'input.ui-input, input[type=text]', pill: '.pill-nav a, .pill-nav button, [role=tab]' };
  for (const [k, sel] of Object.entries(targets)) {
    const l = await pick(sel); if (!l) { console.log(tag, k, 'none'); continue; }
    await l.scrollIntoViewIfNeeded();
    const box = await l.boundingBox();
    const clip = { x: Math.max(0, box.x - 20), y: Math.max(0, box.y - 20), width: Math.min(w - Math.max(0, box.x - 20), box.width + 40), height: box.height + 40 };
    if (k === 'input') { await l.click(); } else { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(150); await page.screenshot({ path: out(`${tag}-${k}-down`), clip }); await page.mouse.up(); }
    await page.waitForTimeout(250);
    await page.screenshot({ path: out(`${tag}-${k}-after`), clip });
    const css = await page.evaluate(() => { const e = document.activeElement; const s = e && getComputedStyle(e); return e ? `${e.tagName}.${e.className} outline=${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} shadow=${s.boxShadow} border=${s.borderColor}` : 'none'; });
    console.log(tag, k, css);
    await page.mouse.click(2, 2);
  }
  // keyboard
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  console.log(tag, 'kbd', await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return `${e.tagName}.${e.className} outline=${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`; }));
  await page.screenshot({ path: out(`${tag}-kbd`) });
  await b.close();
}
