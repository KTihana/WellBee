// Desktop sidebar fit: all 12 sections fit without scrolling at 1280x800 (also with the Sample strip on), EN and HR; shots at 1280x800 and 1280x700 (edge fade cue).
// Headless, own profile. Usage: node scripts/shots/sidebar-fit.mjs [baseUrl]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { boot } from './_boot.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PIN = '246810';
const enter = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
await mkdir('screenshots', { recursive: true });
const browser = await webkit.launch({ headless: true });
for (const lang of ['en', 'hr']) for (const sample of [false, true]) for (const h of [800, 700]) {
  const { ctx, page } = await boot(browser, { w: 1280, h, lang, sample, base: BASE });
  await page.locator('.sidebar__nav a').first().waitFor({ timeout: 30000 });
  const m = await page.evaluate(() => { const n = document.querySelector('.sidebar__nav'); return { sh: n.scrollHeight, ch: n.clientHeight, items: n.querySelectorAll('a').length, fade: /down/.test(n.dataset.more ?? '') }; });
  if (h === 800) ok(m.items >= 12 && m.sh <= m.ch, `${lang} sample=${sample} ${h}px: ${m.items} items, nav ${m.sh}/${m.ch} fits`);
  else ok(m.sh <= m.ch || m.fade, `${lang} sample=${sample} ${h}px: fits or shows the edge fade (${m.sh}/${m.ch}, fade ${m.fade})`);
  const p = `screenshots/sidebar-${lang}-${sample ? 'sample-' : ''}${h}-${stamp}.png`;
  await page.screenshot({ path: p }); console.log(p);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
