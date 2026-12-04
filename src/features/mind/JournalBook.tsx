import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Search } from 'lucide-react';
import { Button, ClearButton, CloseButton, SwipeRow } from '../../components/ui';
import type { DateKey, VentEntry } from '../../lib/db/entities.ts';
import { logRemove, logService, useLog, useToast } from '../../lib/log';
import { appendDictation } from '../../lib/speech/text.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { DreamCta, DreamMic } from '../sleep/DreamCta.tsx';
import { JournalTabs, useFlip } from '../sleep/DreamPage.tsx';
import { FlowText, JournalFoot } from '../sleep/DreamPaper.tsx';
import { shiftDay } from '../sleep/dreamNotes.ts';
import { useDictation } from '../sleep/useDictation.ts';
import { journalList } from './journal.ts';
import './strings.ts';
import '../../styles/dreams.css';

type Link = { label: string; onClick: () => void; aria: string };
interface Item { key: string; entry?: VentEntry }

function useWide(query: string) {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches, () => false,
  );
}
const px = (v: string) => parseFloat(v) || 0;
const SAVE_MS = 700;

function EntryBlock({ blockKey, entry, date, heading, next, autoFocus, onCreated, onRemoved, onRegister, onActive }: {
  blockKey: string; entry?: VentEntry; date: DateKey; heading?: string; next: boolean; autoFocus?: boolean;
  onCreated: (id: string) => void; onRemoved: () => void; onRegister: (key: string, fn: ((piece: string) => void) | null) => void; onActive: () => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(entry?.title ?? '');
  const [text, setText] = useState(entry?.text ?? '');
  const liveId = useRef<string | undefined>(entry?.id);
  const lastSnap = useRef(JSON.stringify([title.trim(), text.trimEnd()]));
  const latest = useRef({ title, text, date });
  latest.current = { title, text, date };
  const bodyRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!entry) return;
    liveId.current = entry.id;
    const s = JSON.stringify([(entry.title ?? '').trim(), entry.text.trimEnd()]);
    if (s !== lastSnap.current) {
      setTitle(entry.title ?? '');
      setText(entry.text);
      lastSnap.current = s;
    }
  }, [entry?.id, entry?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (autoFocus) bodyRef.current?.focus(); }, [autoFocus]);

  const flush = async (d = latest.current) => {
    clearTimeout(timer.current);
    const curSnap = JSON.stringify([d.title.trim(), d.text.trimEnd()]);
    if (curSnap === lastSnap.current) return;
    lastSnap.current = curSnap;
    const svc = logService('ventLog');
    const empty = !d.title.trim() && !d.text.trim();
    if (empty) {
      if (liveId.current) { const id = liveId.current; liveId.current = undefined; await logRemove('ventLog', id, t('mind.journal.removed')); onRemoved(); }
      return;
    }
    const nowTime = new Date().toTimeString().slice(0, 5);
    const rec = { date: d.date, time: entry?.time ?? nowTime, title: d.title.trim() || undefined, text: d.text.trimEnd() };
    try {
      if (liveId.current) await svc.update(liveId.current, rec);
      else { const created = await svc.create(rec); liveId.current = created.record.id; onCreated(created.record.id); }
    } catch { useToast.getState().show(t('log.error')); }
  };
  useEffect(() => () => { void flush(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: { title?: string; text?: string }) => {
    const nextT = patch.title ?? latest.current.title;
    const nextB = patch.text ?? latest.current.text;
    if (patch.title !== undefined) setTitle(patch.title);
    if (patch.text !== undefined) setText(patch.text);
    const nextD = { title: nextT, text: nextB, date: latest.current.date };
    latest.current = nextD;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(nextD); }, SAVE_MS);
  };
  const setRef = useRef(set);
  setRef.current = set;

  useEffect(() => {
    onRegister(blockKey, (piece) => { setRef.current({ text: appendDictation(latest.current.text, piece) }); bodyRef.current?.focus(); });
    return () => onRegister(blockKey, null);
  }, [blockKey, onRegister]);

  return (
    <div className={`dblock jpage__edit${next ? ' dblock--next' : ''}`} data-block-key={blockKey} data-testid="mind-journal-paper" onFocus={onActive}>
      {heading ? <div className="jpage__date" data-testid="mind-journal-date">{heading}</div> : null}
      <div className="jpage__titlewrap" style={{ '--title-scale': title.length > 34 ? 0.72 : title.length > 24 ? 0.86 : 1 } as CSSProperties}>
        <span className="jpage__titlemirror" aria-hidden="true">{title ? <span className="jpage__hl">{title}</span> : null}{'\u200b'}</span>
        <input className="jpage__field jpage__title" value={title} onChange={(e) => set({ title: e.target.value })} placeholder={t('mind.journal.titlePh')} aria-label={t('mind.journal.titlePh')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); bodyRef.current?.focus(); } }} data-testid="mind-journal-title" />
      </div>
      <FlowText value={text} onChange={(v) => set({ text: v })} placeholder={t('mind.journal.dearDiary')} label={t('mind.journal.title')} inputRef={bodyRef} testId="mind-journal-text" />
    </div>
  );
}

/** Mind > Journal as the ruled, handwritten notebook: "Dear diary..." on the page, multi-page overflow, day tabs, and All pages sheet. */
export function JournalBook({ today, day, onDay }: { today: DateKey; day: DateKey; onDay: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const log = useLog('ventLog');
  const wide = useWide('(min-width: 900px)');
  const spread = wide;
  const cols = spread ? 2 : 1;

  const appendRef = useRef<((piece: string) => void) | null>(null);
  const dictation = useDictation((p) => appendRef.current?.(p));

  const persisted = useMemo(
    () => log.items.filter((e) => !e.deletedAt && e.date === day).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [log.items, day],
  );
  const hasEntry = useMemo(() => new Set(log.items.filter((e) => !e.deletedAt).map((e) => e.date)), [log.items]);

  const alias = useRef(new Map<string, string>());
  const [ver, bump] = useState(0);
  const [blank, setBlank] = useState<{ day: string; key: string; at: number; seen?: Set<string> } | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const want = useRef<'first' | 'last'>('first');
  const goKey = useRef<string | null>(null);
  const registry = useRef(new Map<string, (piece: string) => void>());
  const active = useRef<string | null>(null);

  const [allOpen, setAllOpen] = useState(false);
  const [q, setQ] = useState('');
  const [revealed, setRevealed] = useState<string | null>(null);

  const items = useMemo<Item[]>(() => {
    void ver;
    const out: Item[] = persisted.map((e) => ({ key: alias.current.get(e.id) ?? `v:${e.id}`, entry: e }));
    const b = blank && blank.day === day && !(blank.seen && persisted.some((d) => !blank.seen!.has(d.id) && (alias.current.get(d.id) ?? `v:${d.id}`) !== blank.key)) ? blank : null;
    if (b && !out.some((x) => x.key === b.key)) out.splice(Math.min(b.at, out.length), 0, { key: b.key });
    else if (!b && out.length === 0) out.push({ key: `new:${day}` });
    return out;
  }, [persisted, blank, day, ver]);
  const lastIsSaved = !!items[items.length - 1]?.entry;

  useEffect(() => {
    appendRef.current = (piece) => { const k = active.current && registry.current.has(active.current) ? active.current : items[items.length - 1]?.key; if (k) registry.current.get(k)?.(piece); };
    return () => { appendRef.current = null; };
  }, [items]);

  const lang = i18n.language === 'en' ? 'en-GB' : i18n.language;
  const fmt = (o: Intl.DateTimeFormatOptions) => (date: string) => new Intl.DateTimeFormat(lang, o).format(new Date(`${date}T12:00:00`));
  const heading = fmt({ weekday: 'short', day: 'numeric', month: 'long' });
  const short = fmt({ weekday: 'short', day: 'numeric' });
  const letter = fmt({ weekday: 'narrow' });

  useEffect(() => { setPage(want.current === 'last' ? 1e6 : 0); want.current = 'first'; setBlank(null); }, [day]);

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

  const before = shiftDay(day, -1), after = shiftDay(day, 1);
  const prev: Link = cur > 0
    ? { label: short(day), aria: `${t('mind.journal.older')}, ${heading(day)}`, onClick: () => setPage(cur - 1) }
    : { label: short(before), aria: `${t('mind.journal.older')}, ${heading(before)}`, onClick: () => { want.current = 'last'; onDay(before); } };
  const next: Link | undefined = cur < count - 1
    ? { label: short(day), aria: `${t('mind.journal.newer')}, ${heading(day)}`, onClick: () => setPage(cur + 1) }
    : day < today ? { label: short(after), aria: `${t('mind.journal.newer')}, ${heading(after)}`, onClick: () => { want.current = 'first'; onDay(after); } } : undefined;
  const swipe = useFlip(prev, next);
  const counter = count > 1 ? `${cur + 1}/${count}` : undefined;
  const end = day >= shiftDay(today, -6) ? today : day;
  const days = Array.from({ length: 7 }, (_, k) => shiftDay(end, k - 6));

  const another = () => {
    const key = `new:${day}:${Date.now()}`;
    setBlank({ day, key, at: persisted.length }); setFocusKey(key); setPage(spread ? page : items.length);
  };

  const onRegister = useCallback((key: string, fn: ((piece: string) => void) | null) => {
    if (fn) registry.current.set(key, fn); else registry.current.delete(key);
  }, []);

  const block = (it: Item, i: number, withHeading: boolean) => (
    <EntryBlock key={it.key} blockKey={it.key} entry={it.entry} date={day} heading={withHeading ? heading(day) : undefined} next={i > 0}
      autoFocus={focusKey === it.key}
      onCreated={(id) => { alias.current.set(id, it.key); bump((n) => n + 1); }}
      onRemoved={() => { if (it.entry) alias.current.set(it.entry.id, `${it.key}~`); setBlank({ day, key: it.key, at: i, seen: new Set(persisted.filter((d) => d.id !== it.entry?.id).map((d) => d.id)) }); }}
      onRegister={onRegister}
      onActive={() => { active.current = it.key; }} />
  );
  const anotherLine: ReactNode = lastIsSaved ? <button type="button" className="dnext" onClick={another} data-testid="mind-journal-another">{t('mind.journal.another')}</button> : null;
  const tabs = <JournalTabs days={days} has={(d) => hasEntry.has(d)} current={day} label={heading} letter={letter} onPick={(d) => { want.current = 'first'; if (d === day) setPage(0); onDay(d); }} />;
  const mic = <DreamMic dictation={dictation} testId="mind-journal-mic" />;
  const list = useMemo(() => journalList(log.items, q), [log.items, q]);

  return (
    <div className="dd" data-testid="mind-journal">
      <div className="dd__tools">
        <Button size="sm" onClick={() => setAllOpen(true)} data-testid="mind-journal-all"><BookOpen className="nav-icon" aria-hidden="true" />{t('mind.journal.showAll')}</Button>
      </div>
      <DreamCta dictation={dictation} />
      <div className="dd__main">
        {!spread ? (
          <div className="journal journal--single" {...swipe} data-testid="mind-journal-pages">
            <div className="journal__book" ref={bookRef}>
              <section className="jpage jpage--right" data-testid="mind-journal-page" aria-label={heading(day)}>
                <span className="jpage__margin" aria-hidden="true" />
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
        ) : (
          <div className="journal" {...swipe} data-testid="mind-journal-pages">
            <div className="journal__book" ref={bookRef}>
              <section className="jpage jpage--left" data-testid="mind-journal-page" aria-label={heading(day)}>
                <span className="jpage__margin" aria-hidden="true" />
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
        )}
      </div>
      <Sheet open={allOpen} onClose={() => setAllOpen(false)} labelledBy="mind-journal-all-t">
        <div className="sheet__body" data-testid="mind-journal-all-sheet">
          <div className="sheet__head"><h2 id="mind-journal-all-t" className="ui-card__title">{t('mind.journal.showAll')}</h2><CloseButton onClick={() => setAllOpen(false)} /></div>
          <label className="sleep-diary__search">
            <Search className="nav-icon" aria-hidden="true" />
            <input type="search" className="ui-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('mind.journal.search')} aria-label={t('mind.journal.search')} data-testid="journal-search" />
            {q && <ClearButton className="sleep-diary__clear" aria-label={t('search.clear')} onClick={() => setQ('')} />}
          </label>
          {list.length === 0 ? <p className="ui-muted" data-testid="journal-empty">{t(q ? 'mind.journal.noMatch' : 'mind.journal.empty')}</p> : (
            <ul className="water__list" data-testid="journal-list">
              {list.map((e) => (
                <li key={e.id}>
                  <SwipeRow id={e.id} revealed={revealed === e.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void log.remove(e.id, t('mind.journal.removed')); }} label={t('mind.journal.remove')} testId="journal-entry">
                    <button type="button" className="mind-entry jpage__open" onClick={() => { setAllOpen(false); onDay(e.date); }}>
                      <div className="mind-entry__head"><span className="mind-entry__date">{short(e.date)}</span><span className="mind-entry__time">{e.time}</span></div>
                      <p className="mind-entry__text">{e.title ? `${e.title} — ` : ''}{e.text}</p>
                    </button>
                  </SwipeRow>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </div>
  );
}
