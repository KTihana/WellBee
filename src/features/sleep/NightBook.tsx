import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type MutableRefObject, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { DateKey, Dream } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { nightContext } from '../../lib/sleep-insights.ts';
import { entryMinutes } from '../../lib/sleep.ts';
import { DreamMic } from './DreamCta.tsx';
import { DreamBlock, JournalFoot } from './DreamPaper.tsx';
import { JournalTabs, useFlip } from './DreamPage.tsx';
import { nightDreams, shiftDay } from './dreamNotes.ts';
import { lenText } from './format.ts';
import { useDreamMigration, useSleepInputs } from './hooks.ts';
import type { useDictation } from './useDictation.ts';
import './dreamStrings.ts';

type Link = { label: string; onClick: () => void; aria: string };
type Dictation = ReturnType<typeof useDictation>;
interface Item { key: string; dream?: Dream }

function useWide(query: string) {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches, () => false);
}
const px = (v: string) => parseFloat(v) || 0;

interface Props {
  day: DateKey;
  today: DateKey;
  onDay: (d: DateKey) => void;
  /** wide screens show the night as an open book (one flow across two pages); otherwise one page at a time */
  allowSpread?: boolean;
  dictation: Dictation;
  appendRef: MutableRefObject<((piece: string) => void) | null>;
  testPrefix: string;
  /** open this dream's page (a counter makes picking the same dream twice work) */
  pick?: { id: string; n: number };
}

/**
 * The journal of one night: the night's dreams (usually one) as ruled pages. Phone and the Sleep card show one page at a time; the desktop
 * diary shows an open book where a long dream flows from the left page onto the right one and on to the next spread. Another dream from the
 * same night starts on the next page. Flipping goes through the night's pages first, then on to the night before / after.
 */
export function NightBook({ day, today, onDay, allowSpread, dictation, appendRef, testPrefix, pick }: Props) {
  const { t, i18n } = useTranslation();
  const log = useLog('dreams');
  const inputs = useSleepInputs();
  useDreamMigration();
  const wide = useWide('(min-width: 900px)');
  /* the open book (two pages side by side) is decided by the screen width, synchronously, so the first frame already has it */
  const spread = !!allowSpread && wide;
  const cols = spread ? 2 : 1;
  const persisted = useMemo(() => nightDreams(log.items, day), [log.items, day]);
  const hasDream = useMemo(() => new Set(log.items.filter((d) => !d.deletedAt).map((d) => d.date)), [log.items]);
  const alias = useRef(new Map<string, string>());
  const [ver, bump] = useState(0);
  const [blank, setBlank] = useState<{ day: string; key: string; at: number; /* a cleared page: gone again once a different dream (an Undo) shows up */ seen?: Set<string> } | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const want = useRef<'first' | 'last'>('first');
  const goKey = useRef<string | null>(null);
  const registry = useRef(new Map<string, (piece: string) => void>());
  const active = useRef<string | null>(null);

  /** The pages of the night: saved dreams in order, plus at most one blank page (a new night, a cleared page, or "another dream"). */
  const items = useMemo<Item[]>(() => {
    void ver;
    const out: Item[] = persisted.map((d) => ({ key: alias.current.get(d.id) ?? `d:${d.id}`, dream: d }));
    const b = blank && blank.day === day && !(blank.seen && persisted.some((d) => !blank.seen!.has(d.id) && (alias.current.get(d.id) ?? `d:${d.id}`) !== blank.key)) ? blank : null;
    if (b && !out.some((x) => x.key === b.key)) out.splice(Math.min(b.at, out.length), 0, { key: b.key });
    else if (!b && out.length === 0) out.push({ key: `new:${day}` });
    return out;
  }, [persisted, blank, day, ver]);
  const lastIsSaved = !!items[items.length - 1]?.dream;

  /* the dictation goes into the page you are on (else the last one) */
  useEffect(() => {
    appendRef.current = (piece) => { const k = active.current && registry.current.has(active.current) ? active.current : items[items.length - 1]?.key; if (k) registry.current.get(k)?.(piece); };
    return () => { appendRef.current = null; };
  }, [appendRef, items]);

  const lang = i18n.language === 'en' ? 'en-GB' : i18n.language;
  const fmt = (o: Intl.DateTimeFormatOptions) => (date: string) => new Intl.DateTimeFormat(lang, o).format(new Date(`${date}T12:00:00`));
  const heading = fmt({ weekday: 'short', day: 'numeric', month: 'long' });
  const short = fmt({ weekday: 'short', day: 'numeric' });
  const letter = fmt({ weekday: 'narrow' });

  /* a new night: back to its first (or, flipping backwards, last) page */
  useEffect(() => { setPage(want.current === 'last' ? 1e6 : 0); want.current = 'first'; setBlank(null); }, [day]);
  useEffect(() => {
    if (!pick) return;
    const i = items.findIndex((x) => x.dream?.id === pick.id);
    if (i < 0) return;
    goKey.current = items[i].key; setPage(i);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick?.n]);

  /* ---- the open book: one flow in columns across both pages ---- */
  const bookRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const [flowH, setFlowH] = useState<number | undefined>();
  const [singleColW, setSingleColW] = useState<number | undefined>();
  const [spreads, setSpreads] = useState(1);
  const step = useRef(0);
  const measure = useCallback(() => {
    const book = bookRef.current, clip = clipRef.current, flow = flowRef.current;
    if (!book || !clip || !flow) return;
    const foot = book.querySelector<HTMLElement>('.jpage__foot');
    const fieldEl = flow.querySelector<HTMLElement>('.jpage__text');
    const line = fieldEl ? px(getComputedStyle(fieldEl).lineHeight) : 30;
    const avail = book.clientHeight - px(getComputedStyle(clip).top) - (foot?.offsetHeight ?? 0) - 2;
    if (line > 0) { const h = Math.floor(avail / line) * line; setFlowH((c) => (c === h ? c : h)); }
    const cs = getComputedStyle(flow);
    const gap = px(cs.columnGap), padL = px(cs.paddingLeft), padR = px(cs.paddingRight);
    const colW = (flow.clientWidth - padL - padR - (cols - 1) * gap) / cols;
    if (colW <= 0) return;
    if (!spread) setSingleColW((c) => (c === colW ? c : colW));
    step.current = cols * (colW + gap);
    const cs2 = Math.max(cols, Math.round((flow.scrollWidth - padL - padR + gap) / (colW + gap)));
    setSpreads(Math.ceil(cs2 / cols));
  }, [cols, spread]);
  useLayoutEffect(() => { measure(); });
  useEffect(() => {
    const flow = flowRef.current, book = bookRef.current;
    if (!flow || !book) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(book);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [spread, measure, day]);

  const count = spreads;
  const cur = Math.min(page, count - 1);
  /* keep the visible spread in step with the page number, and the page number in step with where typing scrolled to */
  useLayoutEffect(() => {
    const clip = clipRef.current;
    if (!clip || !step.current) return;
    const f = flowRef.current;
    if (goKey.current) {
      const el = f?.querySelector<HTMLElement>(`[data-block-key="${CSS.escape(goKey.current)}"]`);
      const r2 = el?.getClientRects()[0];
      if (r2 && f) {
        const cs = getComputedStyle(f), g = px(cs.columnGap), colW = step.current / cols - g;
        const k = Math.round((r2.left - f.getBoundingClientRect().left - px(cs.paddingLeft)) / (colW + g));
        goKey.current = null; setPage(Math.max(0, Math.floor(k / cols))); return;
      }
    }
    clip.scrollLeft = cur * step.current;
  }, [spread, cols, cur, spreads, flowH, singleColW, day]);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onScroll = () => {
    clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      const clip = clipRef.current;
      if (!clip || !step.current) return;
      const s = Math.round(clip.scrollLeft / step.current);
      if (s !== cur) setPage(s); else if (Math.abs(clip.scrollLeft - s * step.current) > 1) clip.scrollLeft = s * step.current;
    }, 90);
  };
  /* ---- flipping ---- */
  const before = shiftDay(day, -1), after = shiftDay(day, 1);
  const prev: Link = cur > 0
    ? { label: short(day), aria: `${t('sleep.diary.older')}, ${heading(day)}`, onClick: () => setPage(cur - 1) }
    : { label: short(before), aria: `${t('sleep.diary.older')}, ${heading(before)}`, onClick: () => { want.current = 'last'; onDay(before); } };
  const next: Link | undefined = cur < count - 1
    ? { label: short(day), aria: `${t('sleep.diary.newer')}, ${heading(day)}`, onClick: () => setPage(cur + 1) }
    : day < today ? { label: short(after), aria: `${t('sleep.diary.newer')}, ${heading(after)}`, onClick: () => { want.current = 'first'; onDay(after); } } : undefined;
  const swipe = useFlip(prev, next);
  const counter = count > 1 ? `${cur + 1}/${count}` : undefined;
  const end = day >= shiftDay(today, -6) ? today : day;
  const days = Array.from({ length: 7 }, (_, k) => shiftDay(end, k - 6));

  const another = () => {
    const key = `new:${day}:${Date.now()}`;
    setBlank({ day, key, at: persisted.length }); setFocusKey(key); setPage(spread ? page : items.length);
  };

  const night = nightContext(inputs, day).night;
  const mins = night ? entryMinutes(night) : undefined;
  const quality = night?.quality ? t(`today.sleep.level.${['awful', 'poor', 'okay', 'good', 'great'][night.quality - 1]}`).toLowerCase() : '';
  const sticker = mins != null ? <div className="jpage__sticker" data-testid="dream-sticker"><b>{lenText(t, mins)}</b>{quality && <span>{quality}</span>}</div> : null;
  const mic = <DreamMic dictation={dictation} testId={`${testPrefix}-mic`} />;

  const block = (it: Item, i: number, withHeading: boolean) => (
    <DreamBlock key={it.key} blockKey={it.key} dream={it.dream} date={day} heading={withHeading ? heading(day) : undefined} next={i > 0}
      autoFocus={focusKey === it.key}
      onCreated={(id) => { alias.current.set(id, it.key); bump((n) => n + 1); }}
      onRemoved={() => { if (it.dream) alias.current.set(it.dream.id, `${it.key}~`); setBlank({ day, key: it.key, at: i, seen: new Set(persisted.filter((d) => d.id !== it.dream?.id).map((d) => d.id)) }); }}
      register={(fn) => { if (fn) registry.current.set(it.key, fn); else registry.current.delete(it.key); }}
      onActive={() => { active.current = it.key; }} />
  );
  const anotherLine: ReactNode = lastIsSaved ? <button type="button" className="dnext" onClick={another} data-testid="dream-another">{t('sleep.diary.another')}</button> : null;

  const tabs = <JournalTabs days={days} has={(d) => hasDream.has(d)} current={day} label={heading} letter={letter} onPick={(d) => { want.current = 'first'; if (d === day) setPage(0); onDay(d); }} />;

  if (!spread) {
    return (
      <div className={`journal${allowSpread ? '' : ' journal--single'}`} {...swipe} data-testid={`${testPrefix}-pages`}>
        <div className="journal__book" ref={bookRef}>
          <section className="jpage jpage--right" data-testid="dream-page" aria-label={heading(day)}>
            <span className="jpage__margin" aria-hidden="true" />
            {sticker}
            {mic}
            <div className="jpage__body" />
            <JournalFoot prev={prev} next={next} count={counter} />
          </section>
          <div key={day} ref={clipRef} className="spread__clip" style={{ height: flowH }} onScroll={onScroll}>
            <div ref={flowRef} className="spread__flow spread__flow--single" style={singleColW ? { columnWidth: `${singleColW}px` } : undefined}
              onInput={() => requestAnimationFrame(measure)}
              onClick={(e) => { if (e.target === e.currentTarget) flowRef.current?.querySelectorAll<HTMLElement>('[contenteditable]')?.[items.length - 1]?.focus(); }}>
              {items.map((it, i) => block(it, i, i === 0))}
              {anotherLine}
            </div>
          </div>
          {tabs}
        </div>
      </div>
    );
  }
  return (
    <div className="journal" {...swipe} data-testid={`${testPrefix}-pages`}>
      <div className="journal__book" ref={bookRef}>
        <section className="jpage jpage--left" data-testid="dream-page" aria-label={heading(day)}>
          <span className="jpage__margin" aria-hidden="true" />
          {sticker}
          {mic}
          <div className="jpage__body" />
          <JournalFoot prev={prev} />
        </section>
        <section className="jpage jpage--right">
          <span className="jpage__margin" aria-hidden="true" />
          <div className="jpage__body" />
          <JournalFoot next={next} count={counter} />
        </section>
        <div key={day} ref={clipRef} className="spread__clip" style={{ height: flowH }} onScroll={onScroll}>
          <div ref={flowRef} className="spread__flow" onInput={() => requestAnimationFrame(measure)}
            onClick={(e) => { if (e.target === e.currentTarget) flowRef.current?.querySelectorAll<HTMLElement>('[contenteditable]')?.[items.length - 1]?.focus(); }}>
            {items.map((it, i) => block(it, i, i === 0))}
            {anotherLine}
          </div>
        </div>
        {tabs}
      </div>
    </div>
  );
}
