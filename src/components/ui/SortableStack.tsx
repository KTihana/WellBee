import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { mergeOrder, moveId } from '../../lib/cardOrder.ts';
import { useCardOrders } from '../../store/cardOrder.ts';
import './sortStrings.ts';
import './sortable.css';

/**
 * Drag-and-drop card order, one layer for every page. Mouse / trackpad: press a card's quiet surface and drag. Touch: press and hold (about 450 ms) and it lifts; drag, let go.
 * Pointer Events (touch, mouse, trackpad), no library. Moving more than 8 px before the lift cancels it, so scrolling and taps are never affected.
 * Buttons, fields, sliders, links and anything marked data-no-drag never start a drag. Keyboard: Alt + Up/Down while focus is inside a card.
 * The order is remembered per page (`pref:order:<pageId>`, synced). Nothing ever moves on its own: only her drag (or keys) changes the order.
 */
export interface SortItem { id: string; node: ReactNode; className?: string; title?: string }

const ROW_COST = 24, EVEN_SLACK = 24, ROW_MIS = 12, STRETCH_MAX = 48, SETTLE_MS = 1500, IDLE_MS = 1500, REBALANCE_MS = 200, HOLD_MS = 450, SLOP = 8, HYST = 5, EDGE = 64, MAX_SCROLL = 14, SCALE = 1.02;
const INTERACTIVE = 'button, a, input, textarea, select, label, summary, [role=button], [role=slider], [role=switch], [role=checkbox], [role=tab], [contenteditable], [data-no-drag], .emoji-row, .glasses, .dream-book, .jpage';
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useCardOrder(pageId: string, defaults: readonly string[]) {
  const saved = useCardOrders((s) => s.orders[pageId]);
  const key = defaults.join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const order = useMemo(() => mergeOrder(saved ?? [], defaults), [saved, key]);
  const commit = useCallback((ids: string[]) => useCardOrders.getState().setOrder(pageId, ids), [pageId]);
  const reset = useCallback(() => useCardOrders.getState().reset(pageId), [pageId]);
  return { order, custom: !!saved?.length, commit, reset };
}

/** Two cards in the first row are stretched to one height only when their heights are close (within 15%, and never by more than STRETCH_MAX): a card is never left half empty. */
const levelOk = (a: number, b: number) => Math.abs(a - b) <= STRETCH_MAX && Math.abs(a - b) <= 0.15 * Math.max(a, b);

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; }
  return null;
}
const isEmpty = (el: Element) => el.childElementCount === 0;

interface Drag { id: string; el: HTMLElement; pid: number; sx: number; sy: number; x: number; y: number; gx: number; gy: number; active: boolean; timer: number; tx: number; ty: number; raf: number; scroller: HTMLElement | null; pending: boolean; mouse: boolean; scale: number; dirty: boolean; cx: number; cy: number; w: number; h: number; s0: number; edgeT: number; edgeB: number; slots: Slot[]; lx: number; ly: number }
interface Slot { id: string; l: number; t: number; r: number; b: number }

export function SortableStack({ pageId, items, className = '', testId, pairFirst }: { pageId: string; items: SortItem[]; className?: string; testId?: string; /** wide screens: the first two cards sit side by side (first row), the rest follow by height (Skin care Products: My shelf, then Face masks beside it) */ pairFirst?: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const ind = useRef<HTMLDivElement>(null);
  const { order, commit } = useCardOrder(pageId, items.map((i) => i.id));
  const [live, setLive] = useState<string[] | null>(null);
  const [say, setSay] = useState('');
  const [lifted, setLifted] = useState(false);
  const shown = live ?? order;
  const shownRef = useRef(shown); shownRef.current = shown;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const st = useRef<Drag | null>(null);
  const snap = useRef<Map<string, DOMRect> | null>(null);
  const focusBack = useRef<Element | null>(null);

  const itemEl = (id: string) => ref.current?.querySelector<HTMLElement>(`:scope > [data-sort-id="${CSS.escape(id)}"]`) ?? null;
  const name = (id: string) => byId.get(id)?.title ?? itemEl(id)?.querySelector('.ui-card__title, h2, h3')?.textContent?.trim() ?? t('sort.card');
  const visible = (ids: string[]) => ids.filter((id) => { const e = itemEl(id); return e && !isEmpty(e); });

  /** Re-render in a new order, remembering where everything was so the others can slide. */
  const reorder = useCallback((next: string[]) => {
    const m = new Map<string, DOMRect>();
    ref.current?.querySelectorAll<HTMLElement>(':scope > [data-sort-id]').forEach((e) => m.set(e.dataset.sortId!, e.getBoundingClientRect()));
    snap.current = m; setLive(next);
  }, []);

  /**
   * Two-column pages (wide screens): masonry. Each card goes into the shorter column (in her order), so both columns end at about the same height and there are no holes.
   * Implemented as a two-column grid of 1px rows: every card spans its own height, so cards keep their natural height and the gap is the token gap (npm run check:snug).
   * Which column a card sits in is chosen before the first paint, and again (still before paint) only when her order changes or a card appears or goes; never on a timer and never when a card
   * just grows or shrinks (then only its span follows, in the same frame), so nothing hops between columns on a tap.
   */
  const touched = useRef(false); // she has pressed a card: from then on only spans follow, columns never rebalance by themselves
  const colOf = useRef<Map<string, number>>(new Map());
  const splitSig = useRef('');
  const rowOn = useRef(true); // the first row is stretched level (only where it does not unbalance the columns)
  const lastH = useRef<Map<string, number>>(new Map()); // the height each card was given (its own, or the stretched one), to tell our own changes from a real resize
  const applySplit = useCallback((recompute: boolean) => {
    const c = ref.current; if (!c) return;
    const all = [...c.querySelectorAll<HTMLElement>(':scope > [data-sort-id]')];
    const two = getComputedStyle(c).columnCount === '2';
    if (!two) {
      if (c.hasAttribute('data-masonry')) { c.removeAttribute('data-masonry'); all.forEach((e) => { e.style.gridColumn = ''; e.style.gridRow = ''; }); }
      splitSig.current = ''; return;
    }
    c.setAttribute('data-masonry', '');
    const held = st.current?.el;
    all.forEach((e) => { e.style.alignSelf = ''; e.removeAttribute('data-stretch'); }); // natural heights first
    const meas = all.map((e) => {
      const r = e.getBoundingClientRect(), h = e === held ? e.offsetHeight : r.height;
      const mb = parseFloat(getComputedStyle(e).marginBottom) || 0;
      return { e, mb, h: h > 0 ? h + mb : 0 };
    });
    const vis = meas.filter((m) => m.h > 0);
    const strip = vis.length > 1 && vis[0].e.classList.contains('sortable-item--strip') ? vis[0] : null; // a quiet line above the cards (eating hours): spans both columns, so the cards start on one shared line below it
    const body = strip ? vis.slice(1) : vis;
    const sig = vis.map((m) => m.e.dataset.sortId).join('|');
    if (sig !== splitSig.current) { splitSig.current = sig; if (!st.current?.active) recompute = true; } // never while a card is held, and after a drop the cards stay exactly where she put them
    if (recompute) {
      const colH = [0, 0]; colOf.current = new Map(); rowOn.current = true;
      const hs = body.map((m) => m.h), side: number[] = hs.map((h) => { const k = colH[0] <= colH[1] ? 0 : 1; colH[k] += h; return k; });
      const diff = () => Math.abs(colH[0] - colH[1]);
      if (hs.length <= 16) { // small stack: her first card stays top left; among splits that are about equally even, the one closest to a plain top-to-bottom, left-to-right fill
        const n = hs.length, tot = hs.reduce((a, b) => a + b, 0), cand: { d: number; m: number; row: number; on: boolean }[] = [];
        let min = Infinity;
        for (let r = 0; r < (1 << (n - 1)); r++) {
          const m = r << 1; let a = 0; for (let i = 0; i < n; i++) if (m & (1 << i)) a += hs[i];
          const j = m ? Math.log2(m & -m) : 0; // the first card of the right column
          const t0 = tot - a, t1 = a, row = m ? Math.abs(hs[0] - hs[j]) : 0, nat = Math.abs(t0 - t1);
          let d = nat, on = false;
          if (m && levelOk(hs[0], hs[j])) { const mx = Math.max(hs[0], hs[j]), ds = Math.abs(t0 + mx - hs[0] - (t1 + mx - hs[j])); if (ds <= nat + ROW_COST) { d = ds; on = true; } } // stretch the first row level, but only where it does not unbalance the columns
          cand.push({ d, m, row, on }); if (d < min) min = d;
        }
        let bestM = 0, bestScore = Infinity, bestOn = false;
        for (const { d, m, row, on } of cand) {
          if (d > min + EVEN_SLACK) continue;
          let mis = 0; for (let i = 0; i < n; i++) if (((m >> i) & 1) !== side[i]) mis++;
          const score = (on ? 0 : 3 * STRETCH_MAX) + row * 0.3 + ROW_MIS * mis; // about-equally even splits: a level first row first, then closest to her order
          if (score < bestScore) { bestScore = score; bestM = m; bestOn = on; }
        }
        rowOn.current = bestOn;
        colH[0] = colH[1] = 0;
        for (let i = 0; i < n; i++) { side[i] = (bestM >> i) & 1; colH[side[i]] += hs[i]; }
      }
      else for (let pass = 0; pass < 20; pass++) { // then tidy: any move or swap of cards between the columns that makes them more equal
        let best = diff(), act: [number, number] | null = null;
        const trial = (i: number, j: number) => { // j < 0: move i; else swap i and j
          const c = [...colH]; c[side[i]] -= hs[i]; c[1 - side[i]] += hs[i];
          if (j >= 0) { c[side[j]] -= hs[j]; c[1 - side[j]] += hs[j]; }
          const d = Math.abs(c[0] - c[1]); if (d < best - 0.5) { best = d; act = [i, j]; }
        };
        for (let i = 0; i < hs.length; i++) { trial(i, -1); for (let j = i + 1; j < hs.length; j++) if (side[i] !== side[j]) trial(i, j); }
        if (!act) break;
        const [i, j] = act as [number, number];
        colH[side[i]] -= hs[i]; colH[1 - side[i]] += hs[i]; side[i] = 1 - side[i];
        if (j >= 0) { colH[side[j]] -= hs[j]; colH[1 - side[j]] += hs[j]; side[j] = 1 - side[j]; }
      }
      if (pairFirst && hs.length >= 2) { // the first two cards are the first row, left and right, top-aligned and not stretched; the others are split as evenly as possible (ties: closest to her order)
        rowOn.current = false;
        const n = hs.length, rest = n - 2, greedy = side.slice();
        if (rest <= 14) {
          const cand: { d: number; mis: number; m: number }[] = []; let min = Infinity;
          for (let m = 0; m < (1 << rest); m++) {
            let c0 = hs[0], c1 = hs[1]; for (let i = 0; i < rest; i++) { if (m & (1 << i)) c1 += hs[i + 2]; else c0 += hs[i + 2]; }
            const d = Math.abs(c0 - c1); let mis = 0; for (let i = 0; i < rest; i++) if (((m >> i) & 1) !== greedy[i + 2]) mis++;
            cand.push({ d, mis, m }); if (d < min) min = d;
          }
          let bm = 0, bs = Infinity;
          for (const c of cand) { if (c.d > min + EVEN_SLACK) continue; const sc = c.d * 0.1 + ROW_MIS * c.mis; if (sc < bs) { bs = sc; bm = c.m; } }
          side[0] = 0; side[1] = 1; for (let i = 0; i < rest; i++) side[i + 2] = (bm >> i) & 1;
        } else { colH[0] = hs[0]; colH[1] = hs[1]; side[0] = 0; side[1] = 1; for (let i = 2; i < n; i++) { const k = colH[0] <= colH[1] ? 0 : 1; side[i] = k; colH[k] += hs[i]; } }
      }
      body.forEach((m, i) => colOf.current.set(m.e.dataset.sortId!, side[i]));
    }
    const first = [0, 1].map((k) => body.find((m) => (colOf.current.get(m.e.dataset.sortId!) ?? 0) === k)); // the first row: if its two cards are about as tall, they are stretched to the same height (shared bottom edge)
    const rowH = rowOn.current && first[0] && first[1] && levelOk(first[0].h, first[1].h) ? Math.max(first[0].h, first[1].h) : 0;
    for (const m of meas) {
      if (m.h <= 0) { m.e.style.gridColumn = ''; m.e.style.gridRow = ''; continue; }
      if (m === strip) { m.e.style.gridColumn = '1 / -1'; m.e.style.gridRow = `span ${Math.ceil(m.h - 0.01)}`; continue; }
      const k = colOf.current.get(m.e.dataset.sortId!) ?? 0, stretch = rowH > 0 && (m === first[0] || m === first[1]);
      lastH.current.set(m.e.dataset.sortId!, (stretch ? rowH : m.h) - m.mb);
      m.e.style.gridColumn = String(k + 1); m.e.style.gridRow = `span ${Math.ceil((stretch ? rowH : m.h) - 0.01)}`;
      if (stretch) { m.e.style.alignSelf = 'stretch'; m.e.setAttribute('data-stretch', ''); }
    }
  }, [pairFirst]);

  useLayoutEffect(() => {
    applySplit(false);
    const before = snap.current; snap.current = null;
    if (focusBack.current && document.activeElement !== focusBack.current && focusBack.current.isConnected) (focusBack.current as HTMLElement).focus?.({ preventScroll: true });
    focusBack.current = null;
    const items = ref.current ? [...ref.current.querySelectorAll<HTMLElement>(':scope > [data-sort-id]')] : [];
    if (before) items.forEach((e) => { if (e !== st.current?.el) e.getAnimations().forEach((a) => a.cancel()); }); // read real layout positions, not a slide in progress
    const moved = before && !reduced() ? items.map((e) => { // all reads first, then all writes
      if (e === st.current?.el) return null;
      const b = before.get(e.dataset.sortId!); if (!b) return null;
      const a = e.getBoundingClientRect(); return { e, dx: b.left - a.left, dy: b.top - a.top };
    }) : [];
    moved.forEach((m) => { if (m && (Math.abs(m.dx) > 1 || Math.abs(m.dy) > 1)) m.e.animate([{ transform: `translate(${m.dx}px,${m.dy}px)` }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.2,.7,.3,1)' }); });
    const d = st.current; if (d?.active) { d.pending = false; measure(d); place(d, false); } // after a swap only the card is put back under the pointer; the next swap waits for the pointer to move (a swap here could change the layout again, and again: a setState loop)
  });

  /** One layout read per lift and per swap (never per pointer move): the slots every card occupies now, and the held card's own slot. */
  function measure(d: Drag) {
    const scr = d.scroller;
    d.s0 = scr ? scr.scrollTop : window.scrollY;
    const r = d.el.getBoundingClientRect();
    d.w = d.el.offsetWidth; d.h = d.el.offsetHeight;
    d.cx = r.left + r.width / 2 - d.tx; d.cy = r.top + r.height / 2 - d.ty;
    d.slots = [];
    for (const id of shownRef.current) {
      if (id === d.id) continue;
      const e = itemEl(id); if (!e || isEmpty(e)) continue;
      const b = e.getBoundingClientRect(); d.slots.push({ id, l: b.left, t: b.top, r: b.right, b: b.bottom });
    }
  }

  /** Put the lifted card under the pointer (transform only) and the drop slot where it will land; swap with the card under the pointer once it is clearly past its middle. No layout reads here. */
  function place(d: Drag, swap = true) {
    d.dirty = false;
    const dy = d.s0 - (d.scroller ? d.scroller.scrollTop : window.scrollY);
    const lcx = d.cx, lcy = d.cy + dy; // the slot's centre in the viewport
    d.tx = d.x - d.gx - lcx; d.ty = d.y - d.gy - lcy;
    d.el.style.transform = `translate3d(${d.tx}px,${d.ty}px,0) scale(${d.scale})`;
    const slot = ind.current;
    if (slot) Object.assign(slot.style, { display: 'block', left: `${lcx - d.w / 2}px`, top: `${lcy - d.h / 2}px`, width: `${d.w}px`, height: `${d.h}px` });
    if (d.pending || !swap || Math.hypot(d.x - d.lx, d.y - d.ly) < SLOP / 2) return; // one swap per layout, and only after the pointer has moved since the last one
    const ids = shownRef.current, me = ids.indexOf(d.id);
    for (const sl of d.slots) {
      const top = sl.t + dy, bottom = sl.b + dy;
      if (d.x < sl.l || d.x > sl.r || d.y < top || d.y > bottom) continue;
      const ox = Math.min(sl.r, lcx + d.w / 2) - Math.max(sl.l, lcx - d.w / 2);
      const vertical = ox / Math.min(sl.r - sl.l, d.w) > 0.5;
      const after = ids.indexOf(sl.id) > me;
      const mx = (sl.l + sl.r) / 2, my = (top + bottom) / 2;
      const past = vertical ? (after ? d.y > my + HYST : d.y < my - HYST) : (after ? d.x > mx + HYST : d.x < mx - HYST);
      if (!past) break;
      d.pending = true; d.lx = d.x; d.ly = d.y; const sc = colOf.current.get(sl.id); if (sc !== undefined) colOf.current.set(d.id, sc); // the held card takes the column of the card it passes
      reorder(moveId(ids, d.id, ids.indexOf(sl.id)));
      break;
    }
  }

  const frame = () => {
    const d = st.current; if (!d?.active) return;
    let v = 0;
    if (d.y < d.edgeT + EDGE) v = -MAX_SCROLL * Math.min(1, (d.edgeT + EDGE - d.y) / EDGE);
    else if (d.y > d.edgeB - EDGE) v = MAX_SCROLL * Math.min(1, (d.y - (d.edgeB - EDGE)) / EDGE);
    if (v) { if (d.scroller) d.scroller.scrollTop += v; else window.scrollBy(0, v); d.dirty = true; }
    if (d.dirty) place(d);
    d.raf = requestAnimationFrame(frame);
  };

  const cleanup = () => {
    const d = st.current; if (!d) return;
    clearTimeout(d.timer); cancelAnimationFrame(d.raf);
    document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('touchmove', onTouchMove); document.removeEventListener('contextmenu', onCtx, true); document.removeEventListener('dragstart', onCtx, true); document.removeEventListener('selectstart', onCtx, true);
    document.documentElement.classList.remove('sortable-lifting', 'sortable-pressing');
    if (ind.current) ind.current.style.display = 'none';
    st.current = null;
  };
  function onTouchMove(e: TouchEvent) { if (st.current?.active && e.cancelable) e.preventDefault(); }
  function onCtx(e: Event) { e.preventDefault(); }
  function onMove(e: PointerEvent) {
    const d = st.current; if (!d || e.pointerId !== d.pid) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.active) {
      if (Math.hypot(d.x - d.sx, d.y - d.sy) <= SLOP) return;
      if (d.mouse) { clearTimeout(d.timer); lift(d); } else cleanup(); // mouse / trackpad: moving IS the drag; touch: moving first means scrolling
      if (!d.active) return;
    }
    e.preventDefault(); d.dirty = true; // placed once per animation frame
  }
  function onCancel(e: PointerEvent) {
    const d = st.current; if (!d || e.pointerId !== d.pid) return;
    if (d.active) finish(d, false); else cleanup();
  }
  function onUp(e: PointerEvent) {
    const d = st.current; if (!d || e.pointerId !== d.pid) return;
    if (d.active) finish(d, true); else cleanup();
  }
  function finish(d: Drag, keep: boolean) {
    const el = d.el, from = el.style.transform, id = d.id;
    el.classList.remove('is-lifted'); setLifted(false);
    el.style.transform = '';
    if (!reduced() && from) el.animate([{ transform: from }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.2,.7,.3,1)' });
    const final = shownRef.current;
    cleanup();
    const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', swallow, true); setTimeout(() => window.removeEventListener('click', swallow, true), 350);
    if (keep) { commit(final); const n = final.filter((x) => { const e = itemEl(x); return e && !isEmpty(e); }); setSay(t('sort.dropped', { name: name(id), n: n.indexOf(id) + 1, total: n.length })); }
    else setLive(null);
    setLive(null);
  }
  function lift(d: Drag) {
    d.active = true; setLifted(true);
    try { navigator.vibrate?.(10); } catch { /* unsupported */ }
    document.documentElement.classList.add('sortable-lifting');
    window.getSelection()?.removeAllRanges();
    const r = d.el.getBoundingClientRect();
    d.gx = d.sx - (r.left + r.width / 2); d.gy = d.sy - (r.top + r.height / 2);
    d.el.classList.add('is-lifted');
    d.scroller = scrollerOf(d.el);
    d.scale = reduced() ? 1 : SCALE;
    const box = d.scroller ? d.scroller.getBoundingClientRect() : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    d.edgeT = Math.max(0, box.top); d.edgeB = Math.min(window.innerHeight, box.bottom);
    document.addEventListener('touchmove', onTouchMove, { passive: false }); document.addEventListener('contextmenu', onCtx, true);
    setSay(t('sort.lifted', { name: name(d.id) }));
    measure(d); place(d); d.raf = requestAnimationFrame(frame);
  }

  const onPointerDown = (e: React.PointerEvent) => {
    touched.current = true;
    if (st.current || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const target = e.target as Element;
    const el = target.closest<HTMLElement>('[data-sort-id]');
    if (!el || el.parentElement !== ref.current) return;
    const hit = target.closest(INTERACTIVE); if (hit && el.contains(hit)) return;
    const d: Drag = { id: el.dataset.sortId!, el, pid: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, gx: 0, gy: 0, active: false, timer: 0, tx: 0, ty: 0, raf: 0, scroller: null, pending: false, mouse: e.pointerType !== 'touch', scale: 1, dirty: false, cx: 0, cy: 0, w: 0, h: 0, s0: 0, edgeT: 0, edgeB: 0, slots: [], lx: e.clientX, ly: e.clientY };
    st.current = d; document.documentElement.classList.add('sortable-pressing');
    document.addEventListener('dragstart', onCtx, true); document.addEventListener('selectstart', onCtx, true); // Safari: no native image/link drag or text selection while a card is held
    if (!d.mouse) d.timer = window.setTimeout(() => lift(d), HOLD_MS);
    document.addEventListener('pointermove', onMove, { passive: false }); document.addEventListener('pointerup', onUp); document.addEventListener('pointercancel', onCancel);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable=true]')) return;
    const el = target.closest<HTMLElement>('[data-sort-id]'); if (!el || el.parentElement !== ref.current) return;
    e.preventDefault();
    const id = el.dataset.sortId!, vis = visible(shown), i = vis.indexOf(id), j = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (j < 0 || j >= vis.length) return;
    const next = moveId(shown, id, shown.indexOf(vis[j]));
    focusBack.current = document.activeElement; reorder(next); commit(next);
    const n = visible(next); setSay(t('sort.moved', { name: name(id), n: n.indexOf(id) + 1, total: n.length }));
  };

  useEffect(() => {
    const mq = matchMedia('(min-width: 900px)'), redo = () => { splitSig.current = ''; applySplit(true); };
    mq.addEventListener('change', redo);
    // a card grows or shrinks: its span follows at once. While nobody has touched the page the columns are also re-balanced (right away while it loads, debounced when data arrives late);
    // never within IDLE_MS of a tap or key press and never after a card was pressed, so nothing moves under her finger.
    let lastInput = -Infinity, timer: ReturnType<typeof setTimeout> | undefined;
    const input = () => { lastInput = performance.now(); };
    window.addEventListener('pointerdown', input, true); window.addEventListener('keydown', input, true);
    const c = ref.current, t0 = performance.now(), ro = new ResizeObserver((es) => {
      // a stretched card is as tall as its row, so its content growing is seen on the card inside it: compare the taller of the two
      const grown = (t: Element) => { const it = t.closest<HTMLElement>('[data-sort-id]'); return it ? Math.max(it.getBoundingClientRect().height, it.firstElementChild?.getBoundingClientRect().height ?? 0) - (lastH.current.get(it.dataset.sortId ?? '') ?? -9) : 0; };
      if (es.every((e) => Math.abs(grown(e.target)) < 1.5)) return; /* only our own spans/stretch changed */
      applySplit(performance.now() - t0 < SETTLE_MS && !touched.current);
      clearTimeout(timer);
      timer = setTimeout(() => { if (!touched.current && !st.current && performance.now() - lastInput > IDLE_MS) applySplit(true); }, REBALANCE_MS);
    });
    const watch = () => c?.querySelectorAll(':scope > [data-sort-id]').forEach((e) => { ro.observe(e); if (e.firstElementChild) ro.observe(e.firstElementChild); });
    watch(); const mo = c ? new MutationObserver(watch) : null; if (c) mo?.observe(c, { childList: true });
    return () => { mq.removeEventListener('change', redo); ro.disconnect(); mo?.disconnect(); clearTimeout(timer); window.removeEventListener('pointerdown', input, true); window.removeEventListener('keydown', input, true); };
  }, [applySplit]);
  useEffect(() => cleanup, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the saved order catches up after a drop / key move (live was only the preview)
  useEffect(() => { if (live && !st.current?.active && JSON.stringify(live) === JSON.stringify(order)) setLive(null); }, [live, order]);

  return (
    <>
      <div ref={ref} className={`sortable ${className}`.trim()} data-testid={testId} data-pair-first={pairFirst || undefined} data-lifted={lifted || undefined} onPointerDown={onPointerDown} onKeyDown={onKeyDown}>
        {shown.map((id) => { const it = byId.get(id); return it ? <div key={id} data-sort-id={id} className={`sortable-item ${it.className ?? ''}`.trim()}>{it.node}</div> : null; })}
      </div>
      <div className="sr-only" role="status" aria-live="polite">{say}</div>
      {createPortal(<div ref={ind} className="sortable-slot" aria-hidden="true" />, document.body)}
    </>
  );
}
