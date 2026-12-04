// Card padding symmetry. HEADLESS ONLY. Usage: npm run check:padding [baseUrl]   (dev server must be running; exit 1 on findings)
// Visits every route / sub-tab at phone 390x844 and desktop 1280x800 in Chromium and WebKit (seeded demo data). For every visible .ui-card it measures
// the inset from the card's inner edge (inside the border) to the first / last visible content (text glyph boxes via Range, so line-height leading counts as
// real gap; plus images, svg, form controls and anything with its own background or border) and flags:
//   top vs bottom differ by more than 2px, left vs right by more than 2px when the content is full width, or an inset that is not the card padding token (+-3px).
// PAD_ROUTES=nutrition,me limits routes by prefix, PAD_ENGINES=chromium limits engines, PAD_SHOW=1 prints passes too.
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const TOL = 2;
const PAD_TOL = 3;
const ROUTES = ['', 'peptides/today', 'peptides/log', 'peptides/supplies', 'peptides/guide', 'mind/today', 'mind/mood', 'mind/screen', 'calendar', 'calendar/routines', 'nutrition/diary', 'nutrition/recipes', 'nutrition/inventory', 'nutrition/supplements',
  'fitness/today', 'fitness/plan', 'fitness/routines', 'fitness/progress', 'fitness/body', 'sleep', 'sleep/dreams', 'skincare/today', 'skincare/plan', 'skincare/products', 'skincare/progress', 'skincare/massage', 'skincare/treatments', 'haircare/today', 'haircare/plan', 'haircare/products', 'haircare/progress', 'teeth/today', 'teeth/plan', 'teeth/products', 'teeth/gums', 'teeth/guide', 'haircare/treatments', 'cycle', 'cycle/history',
  'dna', 'health/labs', 'health/checkups', 'health/symptoms', 'health/gut', 'health/history', 'health/review', 'health/experiments', 'settings/settings'];
const only = (process.env.PAD_ROUTES ?? '').split(',').filter(Boolean);
const engines = [['chromium', chromium], ['webkit', webkit]].filter(([n]) => !process.env.PAD_ENGINES || process.env.PAD_ENGINES.split(',').includes(n));
const VIEWS = [['phone', 390, 844], ['desktop', 1280, 800]].filter(([n]) => !process.env.PAD_VIEWS || process.env.PAD_VIEWS.split(',').includes(n));
let failed = false;
let total = 0;
let off = 0;

function measure() {
  const TILES = '.cal-cell, .hair-cell, .skin-cell, .cycle-day';
  const px = (v) => parseFloat(v) || 0;
  const visible = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  const out = [];
  for (const card of document.querySelectorAll('.ui-card')) {
    if (!visible(card)) continue;
    const stretchedH = card.getBoundingClientRect().height;
    const prevAlign = card.style.alignSelf; card.style.alignSelf = 'start'; // a grid/flex-stretched card has extra room that is not padding; measure its natural height
    const cr = card.getBoundingClientRect();
    if (cr.width < 40 || cr.height < 20) continue;
    const cs = getComputedStyle(card);
    const inner = { t: cr.top + px(cs.borderTopWidth), b: cr.bottom - px(cs.borderBottomWidth), l: cr.left + px(cs.borderLeftWidth), r: cr.right - px(cs.borderRightWidth) };
    const pad = px(cs.paddingTop);
    let t = Infinity, b = -Infinity, l = Infinity, r = -Infinity, firstTag = '', lastTag = '', firstNode = null, lastNode = null;
    const add = (rect, tag, node) => {
      if (rect.width < 0.5 || rect.height < 0.5) return;
      if (rect.top < t) { t = rect.top; firstTag = tag; firstNode = node; }
      if (rect.bottom > b) { b = rect.bottom; lastTag = tag; lastNode = node; }
      l = Math.min(l, rect.left); r = Math.max(r, rect.right);
    };
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const clipped = (el) => { // inside a scroller / hidden-overflow box that cuts it off
      for (let e = el.parentElement; e && e !== card; e = e.parentElement) {
        const o = getComputedStyle(e);
        if (/(hidden|auto|scroll|clip)/.test(o.overflowX + o.overflowY)) { const er = e.getBoundingClientRect(); const rr = el.getBoundingClientRect(); if (rr.bottom <= er.top || rr.top >= er.bottom || rr.right <= er.left || rr.left >= er.right) return true; }
      }
      return false;
    };
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === 3) {
        if (!n.nodeValue.trim()) continue;
        const el = n.parentElement;
        if (!visible(el) || clipped(el)) continue;
        const ecs = getComputedStyle(el);
        if (ecs.position === 'fixed') continue;
        range.selectNodeContents(n);
        for (const rc of range.getClientRects()) add(rc, `"${n.nodeValue.trim().slice(0, 24)}"`, el);
        continue;
      }
      const el = n;
      if (!visible(el) || clipped(el)) continue;
      const ecs = getComputedStyle(el);
      if (ecs.position === 'fixed') continue;
      const rc = el.getBoundingClientRect();
      const replaced = /^(IMG|SVG|CANVAS|VIDEO|INPUT|SELECT|TEXTAREA|PROGRESS|METER)$/i.test(el.tagName) && !(el.closest('svg') && el.tagName.toLowerCase() !== 'svg');
      for (const ps of ['::before', '::after']) { // painted pseudo-elements (e.g. the 36px ring inside a 44px icon button) are visible content too
        const pc = getComputedStyle(el, ps);
        if (pc.content === 'none' || pc.position !== 'absolute') continue;
        const pBorder = px(pc.borderTopWidth) > 0 && pc.borderTopStyle !== 'none';
        if (!(pBorder || pc.backgroundColor !== 'rgba(0, 0, 0, 0)')) continue;
        const bl = px(ecs.borderLeftWidth), bt = px(ecs.borderTopWidth);
        const left = rc.left + bl + px(pc.left), top = rc.top + bt + px(pc.top);
        const pw = px(pc.width), ph = px(pc.height);
        if (pw < 4 || ph < 4 || (pw >= cr.width - 2 && ph >= cr.height - 2)) continue;
        add({ left, top, right: left + pw, bottom: top + ph, width: pw, height: ph }, `<${el.tagName.toLowerCase()}${ps}>`, el);
      }
      const tile = el.matches(TILES); // day cells are tappable tiles: their whole box is visible content
      const hasBg = tile || ecs.backgroundColor !== 'rgba(0, 0, 0, 0)' || ecs.backgroundImage !== 'none';
      const hasBorder = px(ecs.borderTopWidth) > 0 && ecs.borderTopStyle !== 'none' && ecs.borderTopColor !== 'rgba(0, 0, 0, 0)';
      if (hasBorder && !hasBg && !replaced) { // a divider (one or two sides) is a thin line, not a box; a full outline counts as the box
        const sides = [['Top', 'top'], ['Right', 'right'], ['Bottom', 'bottom'], ['Left', 'left']].filter(([S]) => px(ecs['border' + S + 'Width']) > 0 && ecs['border' + S + 'Style'] !== 'none');
        if (sides.length < 4) {
          for (const [S, k] of sides) { const wd = px(ecs['border' + S + 'Width']); add(k === 'top' ? { left: rc.left, right: rc.right, top: rc.top, bottom: rc.top + wd, width: rc.width, height: wd } : k === 'bottom' ? { left: rc.left, right: rc.right, top: rc.bottom - wd, bottom: rc.bottom, width: rc.width, height: wd } : rc, `<${el.tagName.toLowerCase()} border-${k}>`, el); }
          continue;
        }
      }
      if (!(replaced || hasBg || hasBorder)) continue;
      if (rc.width >= cr.width - 2 && rc.height >= cr.height - 2) continue; // backdrop
      if (ecs.position === 'absolute' && (rc.width >= cr.width - 2 || rc.height >= cr.height - 2)) continue; // decorative wash
      add(rc, `<${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}>`, el);
    }
    const path = (nd) => { const a = []; for (let e = nd; e && e !== card; e = e.parentElement) a.unshift(e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(' ')[0] : '')); return a.join(' > '); };
    if (!isFinite(t)) { card.style.alignSelf = prevAlign; continue; }
    card.style.alignSelf = prevAlign;
    const stretch = card.closest('[data-stretch]') ? 0 : stretchedH - cr.height; // a first-row card stretched level by SortableStack (only when the two heights are close) is intended
    out.push({ stretch, id: card.getAttribute('data-testid') || (card.className.replace(/ui-card\S*\s*/g, '').trim().split(' ')[0] || '(card)'), cls: card.className, pad, top: t - inner.t, bottom: inner.b - b, left: l - inner.l, right: inner.r - r, w: cr.width, h: cr.height, firstTag, lastTag, firstPath: path(firstNode), lastPath: path(lastNode), y: cr.top + scrollY });
  }
  return out;
}

for (const [engName, engine] of engines) {
  const browser = await engine.launch({ headless: true });
  for (const [viewName, w, h] of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await ctx.addInitScript(() => { try { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'] }, version: 0 })); } catch { /* ignore */ } }); const page = await ctx.newPage();
    page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(String(e))) console.log('PAGEERROR', String(e)); });
    page.setDefaultTimeout(15000);
    await page.goto(`${BASE}/?dnaDemo=1#/`, { waitUntil: 'networkidle' });
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    await page.waitForTimeout(500);
    if (await page.locator('[data-testid=setup-later]').waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator('[data-testid=setup-later]').click();
    await page.waitForTimeout(800);
    await page.evaluate(async () => {
      const { logService } = await import('/src/lib/log/index.ts');
      const { addDays } = await import('/src/lib/recurrence.ts');
      const { dayKey } = await import('/src/features/water/water.ts');
      const { nightMinutes } = await import('/src/lib/sleep.ts');
      const today = dayKey(); let o = 18; const starts = [o];
      for (const g of [28, 29, 27, 28]) { o += g; starts.push(o); }
      for (const s of starts) { const start = addDays(today, -s); await logService('periods').create({ start, end: addDays(start, 4) }); }
      const lv = ['great', 'good', 'okay', 'low', 'rough'];
      for (let i = -12; i <= 0; i++) await logService('moodLog').create({ date: addDays(today, i), time: '20:00', mood: lv[(i + 12) % 5], colour: '#ffd66b', tags: [], ...(i === 0 ? { stress: 3 } : {}) });
      await logService('supplements').create({ name: 'Zinc', dose: 15, doseUnit: 'mg', schedule: { kind: 'everyNDays', startDate: today, interval: 1 }, timesOfDay: ['noon'], withFood: true, reason: 'guide:zinc', basis: 'self', startedOn: today, pregnancySafe: null });
      await logService('inventory').create({ kind: 'food', name: 'Eggs', quantity: 6, unit: 'pcs', location: 'fridge', prices: [], addedOn: today });
      for (let i = 0; i < 7; i++) { const date = addDays(today, -i); await logService('sleepLog').create({ date, bedTime: '23:10', wakeTime: '07:00', durationMin: nightMinutes(date, '23:10', '07:00'), quality: 3 }); }
    });
    await page.waitForTimeout(800);
    for (const r of ROUTES) {
      if (only.length && !only.some((p) => r.startsWith(p))) continue;
      await page.evaluate((x) => { location.hash = '#/' + x; }, r);
      await page.waitForTimeout(700);
      const cards = await page.evaluate(measure);
      for (const c of cards) {
        total++;
        const why = [];
        if (Math.abs(c.top - c.bottom) > TOL) why.push(`top ${c.top.toFixed(1)} vs bottom ${c.bottom.toFixed(1)}`);
        if (c.left < c.pad - PAD_TOL || c.right < c.pad - PAD_TOL) why.push(`crowded sides l ${c.left.toFixed(1)} r ${c.right.toFixed(1)} (pad ${c.pad})`);
        if (Math.abs(c.top - c.pad) > PAD_TOL && Math.abs(c.top - c.bottom) > TOL) why.push(`top not pad ${c.pad}`);
        if (c.stretch > TOL) why.push(`card stretched ${c.stretch.toFixed(0)}px taller than its content (grid/flex stretch: use align-items:start or independent columns)`);
        if (why.length) { failed = true; off++; console.error(`FAIL ${engName}/${viewName} /${r} .${c.id} (${c.firstTag} ... ${c.lastTag}): ${why.join('; ')}${process.env.PAD_PATH ? `\n    first: ${c.firstPath}\n    last: ${c.lastPath}` : ''}`); }
        else if (process.env.PAD_SHOW) console.log(`ok ${engName}/${viewName} /${r} .${c.id} top ${c.top.toFixed(1)} bottom ${c.bottom.toFixed(1)}`);
      }
    }
    await page.context().close();
  }
  await browser.close();
}
console.log(`Padding check: ${total} cards measured, ${off} off.`);
process.exit(failed ? 1 : 0);
