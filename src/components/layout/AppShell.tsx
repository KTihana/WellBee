import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { NavLink, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Settings } from 'lucide-react';
import { ToastHost } from '../log/ToastHost';
import { RanOutPrompt } from '../../features/products/RanOutUi';
import { watchRanOut } from '../../features/products/ranOut';
import { DemoBanner } from './DemoBanner';
import { useCalmUi } from '../../features/calm/ui';
import { useFoodUi } from '../../features/nutrition/ui';
import { useCaffeineCutoffSync } from '../../features/sleep/hooks';
import '../../lib/log/strings';
import { GROUPS, NAV_GROUPS } from './nav';
import { HiddenSection } from '../../features/customize/HiddenSection';
import { isHidden, sectionOff, sectionOfPath, useHiddenSections } from '../../lib/sections';

const CalmSheet = lazy(() => import('../../features/calm/CalmSheet'));
const AddFoodSheet = lazy(() => import('../../features/nutrition/AddFoodSheet'));

const NAV_SCROLL_KEY = 'wellbee-nav-scroll';

/** Phone bottom bar: every section is its own item; the row scrolls sideways. Selecting never scrolls or moves it;
 * the only automatic scroll is one instant reveal when the current route's item is completely out of view. */
function TabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const rowRef = useRef<HTMLElement>(null);
  const hidden = useHiddenSections();
  const restored = useRef(false);
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    if (!restored.current) {
      restored.current = true;
      try { row.scrollLeft = Number(sessionStorage.getItem(NAV_SCROLL_KEY)) || 0; } catch { /* storage blocked */ }
    }
    const active = row.querySelector<HTMLElement>('a.active');
    if (!active) return;
    const left = active.offsetLeft - row.offsetLeft;
    const right = left + active.offsetWidth;
    if (right <= row.scrollLeft || left >= row.scrollLeft + row.clientWidth) {
      row.scrollLeft = Math.max(0, left - (row.clientWidth - active.offsetWidth) / 2); // instant, once
    }
  }, [pathname]);
  const markEdges = () => {
    const row = rowRef.current;
    if (!row) return;
    const more = [row.scrollLeft > 1 ? 'left' : '', row.scrollLeft < row.scrollWidth - row.clientWidth - 1 ? 'right' : ''].join(' ').trim();
    row.dataset.more = more;
  };
  useLayoutEffect(markEdges);
  const remember = () => { markEdges(); try { sessionStorage.setItem(NAV_SCROLL_KEY, String(rowRef.current?.scrollLeft ?? 0)); } catch { /* ignore */ } };
  return (
    <div className="tabbar">
      <nav className="tabbar__row" ref={rowRef} onScroll={remember} aria-label={t('nav.main')}>
        {NAV_GROUPS.filter((g) => !sectionOff(hidden, g.key)).map((g) => (
          <NavLink key={g.key} to={`/${g.path}`} end={!g.path}>
            <g.icon className="nav-icon" aria-hidden="true" /><span>{t(`nav.${g.key}`)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function AppShell() {
  const { t } = useTranslation();
  const hidden = useHiddenSections();
  useEffect(() => watchRanOut(), []);
  // Hide the bottom nav ONLY while the mobile soft keyboard is actually open; restore it immediately when keyboard closes (§20).
  useEffect(() => {
    const vv = window.visualViewport;
    let baseH = Math.max(window.innerHeight, vv?.height ?? 0);
    let wasShrunk = false;
    let blurTimer: number | null = null;
    const isEditable = (el: Element | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || el.isContentEditable) return true;
      if (tag === 'INPUT') {
        const type = (el as HTMLInputElement).type;
        return !['checkbox', 'radio', 'range', 'file', 'button', 'submit', 'reset', 'color'].includes(type);
      }
      return false;
    };
    const syncKb = (fromResize = false) => {
      const curH = vv ? vv.height : window.innerHeight;
      if (curH > baseH) baseH = curH;
      const shrunk = baseH - curH > 120;
      if (shrunk) {
        wasShrunk = true;
        document.documentElement.dataset.kb = 'open';
        document.documentElement.style.setProperty('--vvh', `${Math.round(curH)}px`);
        return;
      }
      // Keyboard just closed via Android's hide/back button: restore nav immediately even if input stayed focused
      if (fromResize && wasShrunk) {
        wasShrunk = false;
        document.documentElement.dataset.kb = '';
        document.documentElement.style.removeProperty('--vvh');
        if (isEditable(document.activeElement)) {
          (document.activeElement as HTMLElement).blur();
        }
        return;
      }
      const mobileTyping = !fromResize && window.innerWidth < 900 && isEditable(document.activeElement);
      document.documentElement.dataset.kb = mobileTyping ? 'open' : '';
      if (!mobileTyping) document.documentElement.style.removeProperty('--vvh');
    };
    const onResize = () => syncKb(true);
    const onFocusIn = (e: FocusEvent) => {
      if (blurTimer !== null) { window.clearTimeout(blurTimer); blurTimer = null; }
      const el = e.target as HTMLElement | null;
      if (!isEditable(el)) return;
      syncKb(false);
      window.setTimeout(() => {
        const inCoach = Boolean(el?.closest('.coach-composer'));
        el?.scrollIntoView({ block: inCoach ? 'nearest' : 'center', behavior: 'smooth' });
      }, 220);
    };
    const onFocusOut = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        wasShrunk = false;
        syncKb(false);
      }, 80);
    };
    vv?.addEventListener('resize', onResize);
    window.addEventListener('resize', onResize);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      vv?.removeEventListener('resize', onResize);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.documentElement.dataset.kb = '';
    };
  }, []);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const hiddenHere = sectionOfPath(pathname);
  const swipeStart = useRef<{ x: number; y: number; t: number } | null>(null);

  const onMainTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) { swipeStart.current = null; return; }
    const target = e.target as HTMLElement | null;
    if (!target) return;
    // Never hijack gestures on inputs, dialogs, Vision Board, Mood Board, SwipeRows, Journal/Dream pages, or horizontally scrollable strips
    if (target.closest('dialog, input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"], .vision-board, .vision-stage, .mb-board, .swipe-row, .journal, .subtabs, .tabbar')) {
      swipeStart.current = null;
      return;
    }
    let cur: HTMLElement | null = target;
    while (cur && cur !== e.currentTarget) {
      const style = window.getComputedStyle(cur);
      if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && cur.scrollWidth > cur.clientWidth + 6) {
        swipeStart.current = null;
        return;
      }
      cur = cur.parentElement;
    }
    const touch = e.touches[0];
    swipeStart.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  };

  const onMainTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const s = swipeStart.current;
    swipeStart.current = null;
    if (!s || e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - s.x;
    const dy = touch.clientY - s.y;
    const dt = Date.now() - s.t;
    // Natural horizontal swipe without hijacking vertical scroll or taps
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4 || dt > 800) return;

    const segs = pathname.split('/').filter(Boolean);
    const group = GROUPS.find((g) => g.path && g.path === segs[0] && g.sections.length > 1);
    if (!group) return;
    const visibleTabs = group.sections;
    if (visibleTabs.length < 2) return;
    const currentTab = segs[1] && visibleTabs.includes(segs[1]) ? segs[1] : visibleTabs[0];
    const idx = visibleTabs.indexOf(currentTab);
    const nextIdx = dx < 0 ? idx + 1 : idx - 1;
    if (nextIdx >= 0 && nextIdx < visibleTabs.length) {
      void navigate(`/${group.path}/${visibleTabs[nextIdx]}`);
    }
  };
  const calm = useCalmUi();
  const foodUi = useFoodUi();
  useCaffeineCutoffSync();

  // Desktop sidebar: when the window is too short for every section, a soft fade on the edge that has more says so (`data-more` up / down; styled in components.css).
  const sideRef = useRef<HTMLElement>(null);
  const markSide = () => {
    const n = sideRef.current;
    if (n) n.dataset.more = [n.scrollTop > 1 ? 'up' : '', n.scrollTop < n.scrollHeight - n.clientHeight - 1 ? 'down' : ''].join(' ').trim();
  };
  useLayoutEffect(() => {
    markSide();
    const n = sideRef.current;
    if (!n || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(markSide);
    ro.observe(n);
    return () => ro.disconnect();
  }, [hidden]);

  return (
    <div className="shell">
      <aside className="shell__sidebar">
        <div className="sidebar__logo">{t('brand')}</div>
        <nav className="sidebar__nav" ref={sideRef} onScroll={markSide} aria-label={t('nav.main')}>
          {NAV_GROUPS.filter((g) => !sectionOff(hidden, g.key)).map((g) => (
            <NavLink key={g.key} to={`/${g.path}`} end={!g.path}>
              <g.icon className="nav-icon" aria-hidden="true" />{t(`nav.${g.key}`)}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__foot">
          <NavLink to="/settings" className="sidebar__settings" data-testid="settings-btn">
            <Settings className="nav-icon" aria-hidden="true" />{t('nav.settings')}
          </NavLink>
        </div>
      </aside>
      <main className="shell__main" onTouchStart={onMainTouchStart} onTouchEnd={onMainTouchEnd}>
        <DemoBanner />
        <div className="topbar phone-only">
          <NavLink to="/settings" className="search-btn" aria-label={t('nav.settings')} data-testid="settings-btn">
            <Settings className="nav-icon" aria-hidden="true" />
          </NavLink>
        </div>
        {hiddenHere && isHidden(hidden, hiddenHere) ? <HiddenSection section={hiddenHere} /> : <Outlet />}
      </main>
      <TabBar />
      <ToastHost />
      <RanOutPrompt />
      <Suspense fallback={null}>
        {foodUi.open && <AddFoodSheet key={`${foodUi.meal}-${foodUi.date}`} />}
        {calm.open && <CalmSheet kind={calm.kind} pattern={calm.pattern} onClose={calm.hide} />}
      </Suspense>
    </div>
  );
}
