// A tab switch must show its final layout in the first painted frame: nothing may move, pop in or reorder afterwards.
// Chromium + WebKit, phone 390x844 and desktop 1280x800, headless. Every main section and every pill sub-tab is opened by tapping its link
// (cold = first visit in this session, warm = second visit); each tap is watched frame by frame for 700 ms.
// Fails when, after the first painted frame, a layout unit (card / sortable item / page child) moves (own CLS-style score > 0.01, or the
// native layout-shift API on Chromium), or when the layout is still changing more than 100 ms after the tap.
// Usage: npm run check:shift [baseUrl] [--report]   (dev server running; --report prints a per-tab table and never fails)
// Env: SHIFT_ENGINES=chromium,webkit  SHIFT_FORMS=phone,desktop  SHIFT_ONLY=fitness  SHIFT_PASSES=cold,warm  SHIFT_SEED=0 to skip seeding
import { chromium, webkit } from 'playwright';

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const REPORT = args.includes('--report');
const PIN = '246810';
const ENGINES = (process.env.SHIFT_ENGINES ?? 'chromium,webkit').split(',');
const FORMS = (process.env.SHIFT_FORMS ?? 'phone,desktop').split(',');
const PASSES = (process.env.SHIFT_PASSES ?? 'cold,warm').split(',');
const ONLY = process.env.SHIFT_ONLY;
const MAX_CLS = 0.01, MAX_SETTLE_MS = 100, WATCH_MS = 1300;

// main sections (nav order) and their pill sub-tabs
const SECTIONS = [
  { path: '', subs: [] }, { path: 'calendar', subs: [] },
  { path: 'nutrition', subs: ['diary', 'recipes', 'inventory', 'supplements'] },
  { path: 'fitness', subs: ['today', 'plan', 'routines', 'progress', 'body'] },
  { path: 'sleep', subs: [] },
  { path: 'skincare', subs: ['today', 'plan', 'products', 'progress', 'massage', 'treatments'] },
  { path: 'haircare', subs: ['today', 'plan', 'products', 'progress', 'treatments'] },
  { path: 'teeth', subs: ['today', 'plan', 'products', 'gums', 'guide'] },
  { path: 'cycle', subs: [] },
  { path: 'health', subs: ['checkups', 'symptoms', 'gut', 'history', 'labs', 'review', 'experiments'] },
  { path: 'peptides', subs: ['today', 'log', 'supplies', 'guide'] },
  { path: 'mind', subs: ['today', 'journal', 'mood', 'screen', 'calm', 'meditate', 'cold'] },
  { path: 'settings', subs: [] },
];
const STEPS = [];
for (const s of SECTIONS) {
  if (!ONLY || ONLY === s.path) STEPS.push({ kind: 'main', to: `/${s.path}`, label: s.path || 'today' });
  if (!ONLY || ONLY === s.path) for (const sub of s.subs) STEPS.push({ kind: 'sub', to: `/${s.path}/${sub}`, label: `${s.path}/${sub}` });
  // the dream diary is a full page opened from the Sleep card's "All pages" link (not a pill), so it is tapped right after Sleep
  if (s.path === 'sleep' && (!ONLY || ONLY === 'sleep')) STEPS.push({ kind: 'main', to: '/sleep/dreams', label: 'sleep/dreams' });
}

/** In the page: starts a frame recorder, then taps the link. Returns the frames after `stop()`. */
const RECORDER = () => {
  window.__rec = (to, ms) => new Promise((resolve) => {
    const links = [...document.querySelectorAll('a')].filter((a) => a.getAttribute('href')?.replace(/^.*#/, '') === to).filter((a) => a.getClientRects().length > 0);
    const link = links.find((a) => a.closest('.subtabs')) ?? links[0];
    if (!link) { resolve({ error: 'no visible link ' + to }); return; }
    const VW = innerWidth, VH = innerHeight;
    const ids = new WeakMap(); let n = 0;
    const idOf = (e) => { let v = ids.get(e); if (!v) { v = ++n; ids.set(e, v); } return v; };
    const units = () => {
      const out = new Map();
      const main = document.querySelector('.shell__main') ?? document.body;
      for (const e of main.querySelectorAll('.ui-card, [data-sort-id], .page-grid > *, .subtabs, .ui-title')) {
        if (e.parentElement?.closest('.ui-card, [data-sort-id]') && !e.matches('[data-sort-id]')) continue;
        const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
        out.set(idOf(e), { l: r.left, t: r.top, w: r.width, h: r.height, n: (e.dataset.sortId || e.dataset.testid || e.className.toString().split(' ')[0] || e.tagName).slice(0, 24) });
      }
      return out;
    };
    const t0 = performance.now();
    let muts = 0, batches = 0;
    const mo = new MutationObserver((m) => { batches++; muts += m.length; }); mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
        const frames = [];
    link.click();
    const tick = () => {
      const t = performance.now() - t0, u = units();
      frames.push({ t, u: [...u], h: document.documentElement.scrollHeight, y: scrollY, path: location.hash, batches, muts, fallback: !!document.querySelector('.suspense-fallback, [data-suspense]') });
      if (t < ms) requestAnimationFrame(tick); else finish();
    };
    const finish = () => {
      mo.disconnect();
      // score: layout units present in two consecutive frames that moved or resized, impact = moved area / viewport * distance fraction
      let cls = 0, lastChange = 0, changes = 0, pops = 0, firstMoved = 0;
      const sig = (f) => f.u.map(([k, r]) => `${k}:${r.l.toFixed(1)},${r.t.toFixed(1)},${r.w.toFixed(1)},${r.h.toFixed(1)}`).join('|') + `|h${f.h}`;
      // frames 0 = first painted frame after the tap. Anything that differs afterwards is movement.
      // The first frame after the tap may still show the old page (a lazy chunk or a transition is pending); the page swap is the first frame
      // with a layout unit the tap-time frame did not have. Everything after the swap frame must stand still.
      const keys0 = new Set(frames[0].u.map(([k]) => k));
      const swap = frames.findIndex((f) => f.u.some(([k]) => !keys0.has(k)));
      const from = swap < 0 ? 0 : swap;
      for (let i = from + 1; i < frames.length; i++) {
        const a = new Map(frames[i - 1].u), b = frames[i];
        let moved = false, score = 0;
        const seen = new Set();
        for (const [k, r] of b.u) {
          seen.add(k); const p = a.get(k);
          if (!p) { pops++; moved = true; continue; }
          const dx = Math.abs(r.l - p.l), dy = Math.abs(r.t - p.t), dw = Math.abs(r.w - p.w), dh = Math.abs(r.h - p.h);
          if (dx > 0.5 || dy > 0.5 || dw > 0.5 || dh > 0.5) {
            moved = true; (window.__movers ??= []).push(`${r.n}@${Math.round(b.t)}ms dy${Math.round(r.t - p.t)} dh${Math.round(r.h - p.h)}`);
            const x0 = Math.max(0, Math.min(p.l, r.l)), y0 = Math.max(0, Math.min(p.t, r.t)), x1 = Math.min(VW, Math.max(p.l + p.w, r.l + r.w)), y1 = Math.min(VH, Math.max(p.t + p.h, r.t + r.h));
            if (x1 > x0 && y1 > y0) score += ((x1 - x0) * (y1 - y0) / (VW * VH)) * (Math.max(dx / VW, dy / VH, dw / VW, dh / VH));
          }
        }
        for (const k of a.keys()) if (!seen.has(k)) { pops++; moved = true; }
        if (moved) { changes++; lastChange = b.t; cls += score; }
      }
      const f0 = frames[from];
      resolve({ movers: (window.__movers ?? []).splice(0).slice(0, 6).join(' '), frames: frames.length, settle: lastChange ? Math.round(lastChange - (frames[from]?.t ?? 0)) : 0, changes, pops, cls: +cls.toFixed(4), units: f0?.u.length ?? 0, finalUnits: frames.at(-1).u.length, batches: frames.at(-1).batches, muts: frames.at(-1).muts, nativeCls: +((window.__ls ?? []).filter((e) => e.t >= t0 + (f0?.t ?? 0)).reduce((s, e) => s + e.v, 0)).toFixed(4), swapMs: Math.round(f0?.t ?? 0), h0: f0?.h, h1: frames.at(-1).h });
    };
    requestAnimationFrame(tick);
  });
};

let failed = false;
const rows = [];
for (const engName of ENGINES) for (const form of FORMS) {
  const engine = engName === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({ headless: true });
  const phone = form === 'phone';
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone && engName === 'chromium' });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__ls = [];
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls.push({ t: e.startTime, v: e.value }); }).observe({ type: 'layout-shift', buffered: true }); } catch { /* not supported (WebKit) */ }
  });
  await page.addInitScript(() => { try { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'], lang: 'en' }, version: 0 })); } catch { /* ignore */ } });
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  else if (await page.locator('.keypad__key').first().isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(800);
  if (process.env.SHIFT_SEED !== '0') {
    const seeded = await page.evaluate(async () => {
      try {
        const { logService } = await import('/src/lib/log/index.ts');
        const { addDays } = await import('/src/lib/recurrence.ts');
        const { dayKey } = await import('/src/features/water/water.ts');
        const today = dayKey();
        if ((await logService('periods').list()).length) return 'already';
        for (let i = 0; i < 6; i++) { const s = addDays(today, -(10 + 28 * i)); await logService('periods').create({ start: s, end: addDays(s, 4) }); await logService('cycleDays').create({ date: s, flow: 3, symptoms: ['cramps'] }); }
        for (let i = 0; i < 14; i++) {
          const d = addDays(today, -i);
          await logService('sleepLog').create({ date: d, bedTime: '23:10', wakeTime: '07:00', durationMin: 410 + (i % 4) * 10, quality: 3 + (i % 3) });
          await logService('moodLog').create({ date: d, mood: ['calm', 'happy', 'tired'][i % 3], colour: '#9bd', intensity: 3, energy: 3 });
          await logService('waterLog').create({ date: d, ml: 250 });
          if (i % 3 === 0) await logService('workouts').create({ date: d, durationMin: 40, kind: 'strength', title: 'Strength', exercises: [{ name: 'Squat', sets: [{ reps: 10, weightKg: 40, done: true }, { reps: 10, weightKg: 40, done: true }] }] });
        }
        return 'ok';
      } catch (e) { return 'skip ' + e; }
    });
    if (!/ok|already/.test(seeded)) console.log(`(${engName}/${form}: no seed: ${seeded})`);
    await page.reload({ waitUntil: 'networkidle' });
    // seeded data makes the reload slower: the lock can show after 3 s, and a missed unlock leaves every tab "not visible"
    if (await page.locator('.keypad__key').first().waitFor({ timeout: 10000 }).then(() => true, () => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    await page.waitForTimeout(1500);
  }
  await page.addInitScript(RECORDER); await page.evaluate(RECORDER);
  for (const pass of PASSES) {
    for (const step of STEPS) {
      let res;
      for (let attempt = 0; attempt < 3 && !res; attempt++) {
        try {
          if (attempt) { // the dev server reloaded the page under us (someone saved a file): unlock again and retry this tap
            await page.waitForTimeout(1500);
            if (await page.locator('.keypad__key').first().isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
            await page.waitForTimeout(1500);
          }
          if (step.kind === 'sub') { // be inside the group on a different pill first (by address), then tap the pill under test
            const g = SECTIONS.find((x) => step.to.startsWith(`/${x.path}/`));
            const other = g.subs.find((x) => `/${g.path}/${x}` !== step.to);
            if (!(await page.evaluate(() => location.hash)).startsWith(`#/${g.path}/`) || step.to.endsWith(`/${g.subs[0]}`)) { await page.evaluate((h) => { location.hash = h; }, `#/${g.path}/${other}`); await page.waitForTimeout(700); }
          }
          // a link inside a card can mount a moment after the page does (cold lazy chunk): wait for it to be visible before the tap
          await page.waitForSelector(`a[href$="#${step.to}"]`, { state: 'visible', timeout: 4000 }).catch(() => {});
          res = await page.evaluate(([to, ms]) => window.__rec(to, ms), [step.to, WATCH_MS]);
        } catch { /* retry */ }
      }
      if (!res) res = { error: 'page kept reloading' };
      const label = `${engName}/${form}/${pass} ${step.label}`;
      if (res.error) { console.log('ERR ', label, res.error); failed = true; continue; }
      const native = engName === 'chromium' ? res.nativeCls : 0;
      const bad = res.cls > MAX_CLS || native > MAX_CLS || res.settle > MAX_SETTLE_MS;
      rows.push({ engName, form, pass, ...step, ...res, bad });
      if (bad) { failed = true; if (process.env.SHIFT_DEBUG) console.log('   moved:', res.movers); if (!REPORT) console.error('FAIL', label, `cls ${res.cls} native ${native} settle ${res.settle}ms changes ${res.changes} pops ${res.pops}`); }
      await page.waitForTimeout(150);
    }
  }
  await browser.close();
}
if (REPORT || process.env.SHIFT_TABLE) {
  console.log('engine\tform\tpass\ttab\tcls\tnative\tswapMs\tsettleMs\tchanges\tpops\tbatches\tunits');
  for (const r of rows) console.log([r.engName, r.form, r.pass, r.label, r.cls, r.nativeCls, r.swapMs, r.settle, r.changes, r.pops, r.batches, `${r.units}->${r.finalUnits}`].join('\t'));
}
const badRows = rows.filter((r) => r.bad);
console.log(`${rows.length} tab switches, ${badRows.length} with layout movement after the first frame (cls > ${MAX_CLS} or still changing after ${MAX_SETTLE_MS} ms)`);
process.exit(failed && !REPORT ? 1 : 0);
