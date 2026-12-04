import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ClipboardPaste, Copy, Feather, X } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import type { DateKey, Dream } from '../../lib/db/entities.ts';
import { logRemove, logService, useToast } from '../../lib/log';
import { appendDictation } from '../../lib/speech/text.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { DreamAiReflect } from './DreamAiReflect.tsx';
import './dreamStrings.ts';

interface Draft { title: string; text: string; lucid: boolean; vivid: boolean; tags: string[]; vividness?: Dream['vividness']; reflection: string }
const fromDream = (d?: Dream): Draft => ({ title: d?.title ?? '', text: d?.text ?? '', lucid: d?.lucid ?? false, vivid: d?.vivid ?? false, tags: d?.tags ?? [], vividness: d?.vividness, reflection: d?.reflection ?? '' });
const isEmpty = (v: Draft) => !v.title.trim() && !v.text.trim() && !v.lucid && !v.vivid && !v.tags.length && !v.vividness && !v.reflection.trim();
const snap = (v: Draft) => JSON.stringify([v.title.trim(), v.text.trimEnd(), v.lucid, v.vivid, v.tags, v.vividness ?? 0, v.reflection.trimEnd()]);
const SAVE_MS = 700;
const STAMPS = [['lucid', 'sleep.dream.lucid'], ['vivid', 'sleep.dream.vividTag']] as const;

/** Plain text as the editor holds it (no trailing line break the browser adds after the last line). */
const readText = (el: HTMLElement) => el.innerText.replace(/\r/g, '').replace(/\n$/, '');

/**
 * The dream text: an editable area without a frame. It is one flow of text (not a textarea), so on the desktop spread it can run from the
 * left page onto the right page and the next spread while you keep typing. The DOM is the source of truth while you type (never re-written,
 * so the caret stays); it is only re-written when the text changes from outside (dictation).
 */
export function FlowText({ value, onChange, placeholder, label, inputRef, testId = 'dream-text' }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; inputRef: RefObject<HTMLDivElement | null>; testId?: string }) {
  const local = useRef(value);
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    if (local.current === value && el.textContent && document.activeElement === el) return;
    if (readText(el) === value) return;
    el.textContent = value;
    local.current = value;
    if (document.activeElement === el) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(r); }
  }, [value, inputRef]);

  return (
    <div ref={inputRef} className="jpage__field jpage__text jpage__flow" contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label}
      data-placeholder={placeholder} data-empty={value ? undefined : ''} spellCheck
      onInput={(e) => { const next = readText(e.currentTarget); local.current = next; onChange(next); }} data-testid={testId} />
  );
}

type Link = { label: string; onClick: () => void; aria: string };

/** The page footer: back (left), a quiet "2/3" when the night has more pages, forward (right). */
export function JournalFoot({ prev, next, count }: { prev?: Link; next?: Link; count?: string }) {
  return (
    <footer className="jpage__foot">
      {prev ? <button type="button" className="jpage__nav jpage__nav--prev" onClick={prev.onClick} aria-label={prev.aria}>{'\u2039'} {prev.label}</button> : <span />}
      <span className="jpage__foot-r">
        {count ? <span className="jpage__count" data-testid="dream-count">{count}</span> : null}
        {next ? <button type="button" className="jpage__nav jpage__nav--next" onClick={next.onClick} aria-label={next.aria}>{next.label} {'\u203a'}</button> : null}
      </span>
    </footer>
  );
}

interface BlockProps {
  /** the saved dream; absent = a blank page that creates one on the first save */
  dream?: Dream;
  date: DateKey;
  /** the date heading, shown on the first page of the night only */
  heading?: string;
  blockKey: string;
  /** put the cursor in the text when the page appears (a new "another dream") */
  autoFocus?: boolean;
  onCreated: (id: string) => void;
  /** called just before the dream is removed because everything on its page was cleared (the page stays, blank) */
  onRemoved: () => void;
  /** the parent's mic pushes dictated text into the active page through this */
  register: (fn: ((piece: string) => void) | null) => void;
  onActive: () => void;
  next?: boolean;
}

/**
 * One dream on the journal paper: title, text, Lucid / Vivid stamps, tags and vividness are all edited in place and saved by themselves
 * (a moment after you stop typing, and when you leave the page). An untouched empty page saves nothing; clearing everything removes the dream
 * (with the usual Undo). The mic records straight into the text.
 */
export function DreamBlock({ dream, date, heading, blockKey, autoFocus, onCreated, onRemoved, register, onActive, next }: BlockProps) {
  const { t, i18n } = useTranslation();
  const [v, setV] = useState<Draft>(() => fromDream(dream));
  const [tagDraft, setTagDraft] = useState('');
  const [interpretOpen, setInterpretOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const latest = useRef(v); latest.current = v;
  const idRef = useRef(dream?.id);
  const saved = useRef(snap(fromDream(dream)));
  const chain = useRef<Promise<void>>(Promise.resolve());
  const bodyRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const regRef = useRef(register); regRef.current = register;
  useEffect(() => {
    regRef.current((piece) => setV((cur) => ({ ...cur, text: appendDictation(cur.text, piece) })));
    return () => regRef.current(null);
  }, []);
  useEffect(() => { if (autoFocus) bodyRef.current?.focus(); }, [autoFocus]);

  /** A saved dream whose title, text, stamps and tags were all cleared is removed (with Undo), on the autosave pause as well as on leaving. */
  const flush = () => {
    const cur = latest.current;
    if (idRef.current && isEmpty(cur)) {
      const id = idRef.current; idRef.current = undefined; saved.current = snap(cur);
      onRemoved();
      chain.current = chain.current.then(() => logRemove('dreams', id, t('sleep.dream.removed')));
      return;
    }
    if (snap(cur) === saved.current) return;
    if (!idRef.current && isEmpty(cur)) return;
    saved.current = snap(cur);
    const data = { title: cur.title.trim(), text: cur.text.trimEnd(), lucid: cur.lucid, vivid: cur.vivid, tags: cur.tags, vividness: cur.vividness, reflection: cur.reflection.trimEnd() || undefined };
    chain.current = chain.current.then(async () => {
      try {
        const svc = logService('dreams');
        if (idRef.current) { const rec = await svc.repo.get(idRef.current); if (rec && !rec.deletedAt) await svc.update(idRef.current, data); }
        else { const r = await svc.create({ date, ...data }); idRef.current = r.record.id; onCreated(r.record.id); }
      } catch { useToast.getState().show(t('log.error')); }
    });
  };
  const flushRef = useRef(flush); flushRef.current = flush;
  useEffect(() => { if (first.current) { first.current = false; return; } const h = setTimeout(() => flushRef.current(), SAVE_MS); return () => clearTimeout(h); }, [v]);
  useEffect(() => () => flushRef.current(), []);

  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const off = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.jpage__tagwrap')) setArmed(null); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [armed]);
  const set = (p: Partial<Draft>) => setV((c) => ({ ...c, ...p }));
  const addTag = (raw: string) => {
    const x = raw.trim().replace(/^#+/, '').slice(0, 24);
    if (x && !latest.current.tags.some((y) => y.toLowerCase() === x.toLowerCase())) set({ tags: [...latest.current.tags, x] });
    setTagDraft('');
  };

  const focusEnd = () => {
    const el = bodyRef.current;
    if (!el) return;
    el.focus();
    const r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
  };
  const hasContent = !!(v.text.trim() || v.title.trim() || v.reflection.trim());

  const copyDream = async () => {
    const out = [v.title.trim(), v.text.trimEnd()].filter(Boolean).join('\n\n');
    if (!out) return;
    try {
      await navigator.clipboard.writeText(out);
      setCopied(true);
      useToast.getState().show(t('sleep.diary.copied'));
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard denied */ }
  };

  const pasteRef = useRef<() => Promise<void>>(null);
  const pasteReflection = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt) return;
      setV((cur) => ({ ...cur, reflection: cur.reflection ? `${cur.reflection}\n${txt}` : txt }));
    } catch { /* clipboard denied */ }
  };
  pasteRef.current = pasteReflection;

  useEffect(() => {
    if (!interpretOpen) return;
    const isMac = /Mac|iPhone|iPad/i.test(navigator.platform);
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'v' || e.altKey || e.shiftKey) return;
      const macCtrl = isMac && e.ctrlKey && !e.metaKey;
      const outsideTa = !(document.activeElement instanceof HTMLTextAreaElement && document.activeElement.dataset.testid === 'dream-reflect-input');
      if (macCtrl || ((e.ctrlKey || e.metaKey) && outsideTa)) {
        e.preventDefault();
        void pasteRef.current?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [interpretOpen]);

  return (
    <div className={`dblock jpage__edit${next ? ' dblock--next' : ''}`} data-block-key={blockKey} data-testid="dream-paper" onFocus={onActive}
      onClick={(e) => { if (!window.getSelection()?.toString() && !(e.target as HTMLElement).closest('input,button,[contenteditable]')) focusEnd(); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) flushRef.current(); }}>
      {heading ? <div className="jpage__date" data-testid="dream-date">{heading}</div> : null}
      <div className="jpage__titlewrap" style={{ '--title-scale': v.title.length > 34 ? 0.72 : v.title.length > 24 ? 0.86 : 1 } as CSSProperties}>
        <span className="jpage__titlemirror" aria-hidden="true">{v.title ? <span className="jpage__hl">{v.title}</span> : null}{'\u200b'}</span>
        <input className="jpage__field jpage__title" value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder={t('sleep.diary.titlePh')} aria-label={t('sleep.diary.titlePh')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); bodyRef.current?.focus(); } }} data-testid="dream-title" />
      </div>
      <FlowText value={v.text} onChange={(x) => set({ text: x })} placeholder={t('sleep.diary.more')} label={t('sleep.dreamFields.text')} inputRef={bodyRef} />
      <div className="jpage__tags">
        {STAMPS.map(([k, label]) => <button key={k} type="button" className={`jpage__stamp${v[k] ? ' on' : ''}`} aria-pressed={v[k]} onClick={() => set({ [k]: !v[k] })} data-testid={`dream-${k}`}>{t(label)}</button>)}
      </div>
      <div className="jpage__tags" data-testid="dream-tags">
        {v.tags.map((x) => (
          <span key={x} className="jpage__tagwrap">
            <button type="button" className="jpage__tag" aria-expanded={armed === x} aria-label={`#${x}`} onClick={() => setArmed(armed === x ? null : x)}>#{x}</button>
            {armed === x && <button type="button" className="jpage__tagx" aria-label={`#${x}, ${t('food.remove')}`} onClick={() => { setArmed(null); set({ tags: v.tags.filter((y) => y !== x) }); }} data-testid="dream-tag-x"><X className="jpage__tagx-i" aria-hidden="true" /></button>}
          </span>
        ))}
        <input className="jpage__tagin" value={tagDraft} maxLength={24} placeholder={'#\u2026'} aria-label={t('sleep.dreamDetail.tagAdd')} enterKeyHint="done" size={Math.max(3, tagDraft.length + 1)}
          onChange={(e) => { const x = e.target.value; if (/[\s,]$/.test(x)) addTag(x); else setTagDraft(x); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(tagDraft); } }} onBlur={() => addTag(tagDraft)} data-testid="dream-tag-input" />
      </div>
      <div className="jpage__feel-row">
        <div className="jpage__feel">{t('sleep.diary.feel')}
          <span className="jpage__pills" role="group" aria-label={t('sleep.dreamFields.vividness')}>
            {([1, 2, 3, 4, 5] as const).map((n) => <button key={n} type="button" className={n <= (v.vividness ?? 0) ? 'on' : ''} aria-label={`${t('sleep.dreamFields.vividness')} ${n}`} aria-pressed={v.vividness === n} onClick={() => set({ vividness: v.vividness === n ? undefined : n })} data-testid={`vivid-${n}`}><svg className="jpage__heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6C6.2 16.2 3.2 13.1 3.2 9.4 3.2 6.8 5.2 4.9 7.6 4.9c1.8 0 3.3 1 4.4 2.8 1.1-1.8 2.6-2.8 4.4-2.8 2.4 0 4.4 1.9 4.4 4.5 0 3.7-3 6.8-8.8 11.2z" /></svg></button>)}
          </span>
        </div>
        {hasContent && (
          <span className="jpage__feel-actions">
            <button
              type="button"
              className={`jpage__reflect-btn${copied ? ' on' : ''}`}
              aria-label={t('sleep.diary.copyLabel')}
              title={t('sleep.diary.copyLabel')}
              onClick={() => void copyDream()}
              data-testid="dream-copy"
            >
              {copied ? <Check className="jpage__reflect-icon" aria-hidden="true" /> : <Copy className="jpage__reflect-icon" aria-hidden="true" />}
            </button>
            <button
              type="button"
              className={`jpage__reflect-btn${v.reflection.trim() ? ' on' : ''}`}
              aria-label={t('sleep.diary.interpretTitle')}
              title={t('sleep.diary.interpretTitle')}
              onClick={() => setInterpretOpen(true)}
              data-testid="dream-interpret"
            >
              <Feather className="jpage__reflect-icon" aria-hidden="true" />
            </button>
          </span>
        )}
      </div>
      <Sheet open={interpretOpen} onClose={() => { setInterpretOpen(false); flushRef.current(); }} labelledBy="dream-interpret-title" className="sheet--center">
        <div className="sheet__body ui-stack dream-reflect-sheet" data-testid="dream-interpret-sheet">
          <div className="sheet__head">
            <h2 id="dream-interpret-title" className="ui-card__title">{t('sleep.diary.interpretTitle')}</h2>
            <CloseButton onClick={() => setInterpretOpen(false)} />
          </div>
          {v.title.trim() && <p className="ui-muted"><strong>{v.title.trim()}</strong></p>}
          <div className="field">
            <textarea
              className="ui-input field__input field__input--area dream-reflect-input"
              value={v.reflection}
              onChange={(e) => set({ reflection: e.target.value })}
              placeholder={t('sleep.diary.interpretPlaceholder')}
              aria-label={t('sleep.diary.interpretTitle')}
              data-autofocus
              data-testid="dream-reflect-input"
            />
          </div>
          <DreamAiReflect
            dream={{ date, title: v.title, text: v.text, lucid: v.lucid, vivid: v.vivid, tags: v.tags }}
            onAppendReflection={(block) => setV((cur) => ({ ...cur, reflection: cur.reflection.trim() ? `${cur.reflection.trimEnd()}\n\n${block}` : block }))}
            onApplyTidy={(tidy) => setV((cur) => ({
              ...cur,
              title: tidy.title || cur.title,
              text: tidy.cleanedText || cur.text,
              tags: [...new Set([...cur.tags, ...tidy.tags])],
            }))}
          />
          <div className="sheet__actions">
            <Button type="button" onClick={() => void pasteReflection()} data-testid="dream-reflect-paste">
              <ClipboardPaste className="nav-icon" aria-hidden="true" />
              {t('sleep.diary.pasteBtn')}
            </Button>
            <Button type="button" variant="primary" className="sheet__save" onClick={() => setInterpretOpen(false)} data-testid="dream-reflect-done">
              {t('sleep.diary.interpretDone')}
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
