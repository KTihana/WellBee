// Dev-only: macro bars (protein, carbs, fat) in below / in / above states. HEADLESS ONLY.
// Usage: node scripts/shots/macro-bars.mjs [below|in|above|noweight|weight|prot-in] [--lavender] [--mono] [--hr] (dev server :3000)
// noweight = no body weight anywhere (protein range from kcal); weight = a Fitness weigh-in of 60 kg; prot-in = weigh-in + protein in range.
import { chromium, webkit } from 'playwright';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const flags = process.argv.slice(3), state = process.argv[2] || 'below', hr = flags.includes('--hr');
const themes = ['light', ...['lavender', 'mono'].filter((x) => flags.includes('--' + x))];
const withWeight = state === 'weight' || state === 'prot-in';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots'); await mkdir(OUT, { recursive: true });
const grams = { below: [60, 0], in: [300, 120], above: [800, 150], noweight: [60, 0], weight: [60, 0], 'prot-in': [300, 120] }[state];
for (const [bn, B] of [['chromium', chromium], ['webkit', webkit]]) for (const [form, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) for (const theme of themes) {
  if (form === 'desktop' && theme !== 'light') continue;
  const br = await B.launch(); const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), hr ? 'hr' : 'en');
  await page.goto(`http://localhost:3000/${theme === 'light' ? '' : `?theme=${theme}`}#/nutrition/diary`, { waitUntil: 'networkidle' });
  const PIN = '246810';
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(400);
  await page.evaluate(async ([g, w]) => {
    const d = await import('/src/features/nutrition/diary.ts'); const fe = await import('/src/features/nutrition/foodEntry.ts');
    const foods = await import('/src/lib/foods/index.ts'); const svc = (await import('/src/lib/log/index.ts')).logService('foodLog');
    if (w) { const b = (await import('/src/lib/log/index.ts')).logService('bodyLog'); await b.create({ date: d.dayKeyOf(), weightKg: 60, source: 'manual' }); }
    const f = await foods.getFood('u-2346396');
    for (const e of await svc.list?.() ?? []) { if (e.day === d.dayKeyOf()) await svc.remove?.(e.id); }
    await svc.create(fe.entryFromFood(f, g[0], 'lunch', d.dayKeyOf(), '13:00', 'test', undefined, 'manual'));
    if (g[1]) { const f2 = await foods.getFood('off-8000500032237'); await svc.create(fe.entryFromFood(f2, g[1], 'dinner', d.dayKeyOf(), '19:00', 'test2', undefined, 'manual')); }
  }, [grams, withWeight]);
  await page.waitForTimeout(800);
  const f = path.join(OUT, `macro-bars-${state}${hr ? '-hr' : ''}-${bn}-${form}-${theme}.png`);
  await page.locator('[data-testid=summary]').screenshot({ path: f });
  console.log(f, await page.locator('[data-testid=bar-protein]').innerText().then((x) => x.replace(/\n/g, ' ')), '|', ...await Promise.all(['protein', 'carbs', 'fat'].map((k) => page.locator(`[data-testid=bar-${k}]`).getAttribute('data-state'))));
  await br.close();
}
