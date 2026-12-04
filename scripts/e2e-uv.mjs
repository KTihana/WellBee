// Live UV e2e. HEADLESS ONLY, Chromium + WebKit. The Open-Meteo API and the geolocation are MOCKED: the real API is never contacted.
// Checks: Settings "Live UV" asks for the location, the one request carries only the rounded coordinates (no referrer, no cookies),
// the Today chip shows "UV n ...", the sheet opens (now, peak, bars, credit), the cached value survives going offline, "Forget location" clears it.
// Usage: node scripts/e2e-uv.mjs [--shots]   (dev server running on :3000). UV_PEAK=5 sets the mocked peak.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'http://localhost:3000', PIN = '246810';
const SHOTS = process.argv.includes('--shots');
const PEAK = Number(process.env.UV_PEAK ?? 5);
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const p2 = (n) => String(n).padStart(2, '0');
const dayStr = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const body = () => {
  const time = [], uv = [], clear = [], daily = [], days = [];
  for (let k = 0; k < 2; k++) {
    const d = new Date(); d.setDate(d.getDate() + k); days.push(dayStr(d));
    for (let h = 0; h < 24; h++) {
      time.push(`${dayStr(d)}T${p2(h)}:00`);
      const s = h > 6 && h < 18 ? Math.sin(Math.PI * (h - 6) / 12) : 0;
      uv.push(Math.round(PEAK * s * 10) / 10); clear.push(Math.round(PEAK * 1.7 * s * 10) / 10);
    }
    daily.push(PEAK);
  }
  return { latitude: 45.8, longitude: 16, hourly: { time, uv_index: uv, uv_index_clear_sky: clear }, daily: { time: days, uv_index_max: daily } };
};

let failed = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };

for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) for (const form of ['phone', 'desktop']) for (const mono of SHOTS ? [false, true] : [false]) {
  if (!SHOTS && form === 'desktop') continue;
  if (SHOTS && mono && form === 'desktop') continue;
  const tag = `${name}/${form}${mono ? '/mono' : ''}`;
  const browser = await engine.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, geolocation: { latitude: 45.81234, longitude: 15.97811 }, permissions: ['geolocation'] });
  const requests = [];
  await ctx.route(/open-meteo\.com/, (route) => { requests.push({ url: route.request().url(), headers: route.request().headers() }); route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body()) }); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { console.log('PAGEERROR', String(e)); failed++; });
  const t = (id) => page.locator(`[data-testid=${id}]`);
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const shot = (n) => SHOTS ? page.screenshot({ path: path.join(OUT, `uv-${n}-${name}-${form}-${mono ? 'mono' : 'light'}-${stamp}.png`), fullPage: true }).then(() => console.log('shot', n)) : null;
  const open = async (hash) => { await page.goto(`${BASE}/?${mono ? 'theme=mono' : ''}#/${hash}`, { waitUntil: 'networkidle' }); if (await t('unlock').isVisible().catch(() => false)) await enter(); await page.waitForTimeout(700); };
  await page.goto(`${BASE}/?${mono ? 'theme=mono' : ''}#/`, { waitUntil: 'networkidle' });
  if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = t('setup-later');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);

  // the browser already allows the location (granted by the context), so Live UV is on by itself: one request, no prompt
  await page.waitForTimeout(1200);
  ok(requests.length === 1, `${tag}: one request on its own once the location is allowed (got ${requests.length})`);
  if (requests[0]) {
    const u = new URL(requests[0].url);
    ok(u.searchParams.get('latitude') === '45.8' && u.searchParams.get('longitude') === '16', `${tag}: coordinates rounded to 1 decimal (${u.searchParams.get('latitude')}, ${u.searchParams.get('longitude')})`);
    ok(!/45\.81|15\.97/.test(requests[0].url), `${tag}: no unrounded coordinate in the URL`);
    ok([...u.searchParams.keys()].sort().join() === 'daily,forecast_days,hourly,latitude,longitude,timezone', `${tag}: only weather params`);
    ok(!requests[0].headers.referer && !requests[0].headers.cookie, `${tag}: no referrer, no cookie`);
  }
  await page.evaluate(() => { location.hash = '/settings/settings'; }); await page.waitForTimeout(800);
  ok((await t('live-uv').getAttribute('aria-checked')) === 'true', `${tag}: Live UV switch is on`);
  await shot('settings-before');
  await t('live-uv').click(); await page.waitForTimeout(400);
  ok((await t('live-uv').getAttribute('aria-checked')) === 'false', `${tag}: switch turns it off`);
  await t('live-uv').click(); await page.waitForTimeout(800);
  ok((await t('live-uv').getAttribute('aria-checked')) === 'true' && requests.length === 1, `${tag}: back on, from the fresh cache (no extra request)`);
  await shot('settings-on');
  await page.evaluate(() => { location.hash = '/'; }); await page.waitForTimeout(900);
  const chip = t('spf-note');
  ok(await chip.isVisible(), `${tag}: chip visible`);
  const txt = (await chip.innerText()).trim();
  ok(/^UV \d+ · /.test(txt), `${tag}: chip text "${txt}"`);
  await shot('today');
  await chip.click(); await page.waitForTimeout(500);
  ok(await t('uv-sheet').isVisible(), `${tag}: sheet opens`);
  ok((await page.locator('.uv-bars__col').count()) >= 6, `${tag}: hourly bars`);
  ok((await t('uv-sheet').innerText()).includes('Open-Meteo.com'), `${tag}: attribution`);
  await shot('sheet');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // offline: the cached forecast still shows after a reload
  await ctx.route(/open-meteo\.com/, (route) => route.abort());
  await open('');
  ok(await t('spf-note').isVisible().catch(() => false), `${tag}: chip from cache while the API is unreachable`);

  await page.evaluate(() => { location.hash = '/settings/settings'; }); await page.waitForTimeout(800);
  await t('uv-forget').click(); await page.waitForTimeout(500);
  ok((await t('uv-forget').count()) === 0, `${tag}: forget location clears it`);
  await page.evaluate(() => { location.hash = '/'; }); await page.waitForTimeout(700);
  const txt2 = (await t('spf-note').innerText().catch(() => '')).trim();
  ok(!/^UV \d/.test(txt2), `${tag}: chip no longer shows UV ("${txt2}")`);
  await browser.close();
}
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
