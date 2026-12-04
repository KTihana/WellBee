import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Apple, Archive, CornerDownLeft, Droplet, Dna, History, Languages, Lock, Palette, Ruler, Search, Settings, Home, Wind, Hand, Eye, CalendarDays, Dumbbell, Moon, Scissors, Sparkles, User, Toothbrush, ShoppingCart, type LucideIcon } from 'lucide-react';
import { Chip, ClearButton, CloseButton } from '../../components/ui';
import './strings.ts';
import type { CalmKind } from '../../lib/db/entities.ts';
import { buildIndex, GROUP_ORDER, searchIndex, type Entry, type GroupId, type Index } from '../../lib/search/engine.ts';
import { dnaEntries, foodEntries, logEntries, navEntries, recipeEntries, routineEntries, type Lang } from '../../lib/search/providers.ts';
import { suggestTry } from '../../lib/search/suggest.ts';
import { loadRecent, pushRecent } from '../../lib/search/recent.ts';
import { useSearchUi } from '../../lib/search/ui.ts';
import { addWater } from '../water/water.ts';
import { useCalmUi } from '../calm/ui.ts';
import { useTryData } from './useTryData.ts';

const ICONS: Record<string, LucideIcon> = {
  droplet: Droplet, dna: Dna, settings: Settings, apple: Apple, palette: Palette, languages: Languages, lock: Lock, archive: Archive, ruler: Ruler,
  toothbrush: Toothbrush, cart: ShoppingCart, wind: Wind, hand: Hand, eye: Eye, today: Home, calendar: CalendarDays, nutrition: Apple, fitness: Dumbbell, sleep: Moon, cycle: Droplet, skincare: Sparkles, haircare: Scissors, me: User,
};

type Row = { kind: 'entry'; entry: Entry; chip?: boolean } | { kind: 'recent'; q: string };
interface Section { key: string; title: string; rows: Row[] }

/** Global search: sheet on phone, command palette on desktop. Results as you type, grouped, arrow keys + Enter. Heavy indexes load on first open. */
export default function SearchPalette() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'hr' ? 'hr' : 'en';
  const navigate = useNavigate();
  const setOpen = useSearchUi((s) => s.setOpen);
  const dialog = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [kbd, setKbd] = useState(false); // the highlighted chip shows only after an arrow key (never on open)
  const [recent, setRecent] = useState<string[]>([]);
  const [indexes, setIndexes] = useState<Partial<Record<GroupId, Index>>>({});
  const [, setLoaded] = useState(0);
  const tryData = useTryData();
  const chips = useMemo(() => suggestTry(tryData, (k) => i18n.getFixedT(lang)(k) as string), [tryData, lang, i18n]);
  // Chips wrap to at most two lines: when they do not fit, the lowest-ranked ones at the end are left out (measured before paint, so nothing visibly shifts).
  const chipsRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ src: Entry[] | null; n: number }>({ src: null, n: Number.POSITIVE_INFINITY });
  const shown = fit.src === chips ? chips.slice(0, fit.n) : chips;
  useLayoutEffect(() => {
    const el = chipsRef.current;
    if (!el) return;
    if (new Set(Array.from(el.children, (c) => (c as HTMLElement).offsetTop)).size > 2) setFit({ src: chips, n: shown.length - 1 });
  }, [chips, shown]);
  useEffect(() => {
    const again = () => setFit({ src: null, n: Number.POSITIVE_INFINITY });
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  }, []);

  useEffect(() => { dialog.current?.showModal(); void loadRecent().then(setRecent); }, []);
  useEffect(() => {
    let live = true;
    const put = (g: GroupId, entries: Entry[]) => { if (live) setIndexes((p) => ({ ...p, [g]: buildIndex(entries) })); };
    put('action', navEntries(lang).filter((e) => e.group === 'action'));
    put('nav', navEntries(lang).filter((e) => e.group === 'nav'));
    // Heavy / decrypted sources load in parallel; results appear as each one arrives.
    void dnaEntries().then((e) => put('dna', e)).catch(() => setLoaded((n) => n + 1));
    void foodEntries(lang).then((e) => put('foods', e)).catch(() => setLoaded((n) => n + 1));
    void logEntries(lang).then((e) => put('logs', e));
    void recipeEntries(lang).then((e) => put('recipes', e));
    void routineEntries().then((e) => put('routines', e));
    return () => { live = false; };
  }, [lang]);

  const sections: Section[] = useMemo(() => {
    if (!q.trim()) {
      const out: Section[] = [];
      if (recent.length) out.push({ key: 'recent', title: t('search.recent'), rows: recent.map((r) => ({ kind: 'recent', q: r })) });
      if (shown.length) out.push({ key: 'quick', title: t('search.quick'), rows: shown.map((entry) => ({ kind: 'entry', entry, chip: true })) });
      return out;
    }
    return GROUP_ORDER.flatMap((g) => {
      const idx = indexes[g];
      const hits = idx ? searchIndex(idx, q, g === 'action' ? 3 : 6) : [];
      return hits.length ? [{ key: g, title: t(`search.group.${g}`), rows: hits.map((h): Row => ({ kind: 'entry', entry: h.entry })) }] : [];
    });
  }, [q, indexes, recent, shown, t]);

  const flat = sections.flatMap((s) => s.rows);
  const count = flat.length;
  useEffect(() => { setActive(0); setKbd(false); }, [q]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const close = () => { dialog.current?.close(); };
  const choose = (row: Row) => {
    if (row.kind === 'recent') { setQ(row.q); return; }
    const { entry } = row;
    void pushRecent(q);
    close();
    if (entry.run === 'water') void addWater();
    else if (entry.run === 'poop' || entry.run === 'bloated') void import('../health/actions.ts').then((m) => (entry.run === 'poop' ? m.quickStool().then((r) => { if (r === 'confirm') navigate('/health/gut?again=1'); }) : void m.logBloating()));
    else if (entry.run === 'teeth:newBrush') void import('../teeth/actions.ts').then((m) => m.newToothbrush());
    else if (entry.run?.startsWith('calm:')) useCalmUi.getState().show(entry.run.slice(5) as CalmKind);
    else if (entry.to) navigate(entry.to);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setKbd(true);
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (count ? (a + 1) % count : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (count ? (a - 1 + count) % count : 0)); }
    else if (e.key === 'Enter' && flat[active]) {
      // Empty field: Enter only runs a result the arrow keys highlighted (never the first chip by accident). Typed text: Enter runs the top result.
      if (!q.trim() && !kbd) return;
      e.preventDefault(); choose(flat[active]);
    }
  };

  let n = -1;
  return (
    <dialog ref={dialog} className="search" aria-label={t('search.label')} onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === dialog.current) close(); }}>
      <div className="search__bar">
        <div className="search__field">
          <Search className="search__icon" aria-hidden="true" />
          <input className="ui-input search__input" type="search" autoFocus autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
            role="combobox" aria-expanded="true" aria-controls={`${uid}-list`} aria-activedescendant={count ? `${uid}-o${active}` : undefined}
            aria-label={t('search.label')} placeholder={t('search.placeholder')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} />
          {q && <ClearButton className="search__clear" aria-label={t('search.clear')} onClick={() => setQ('')} />}
        </div>
        <CloseButton onClick={close} />
      </div>
      <div className="search__list" ref={listRef} id={`${uid}-list`} role="listbox" aria-label={t('search.label')}>
        {q.trim() && count === 0 && <p className="search__empty ui-muted" role="status">{t('search.empty', { q: q.trim() })}</p>}
        {sections.map((s) => (
          <div key={s.key} role="group" aria-labelledby={`${uid}-g-${s.key}`} className="search__group">
            <div className="search__head" id={`${uid}-g-${s.key}`}>{s.title}</div>
            <div className={s.key === 'quick' ? 'search__chips' : undefined} ref={s.key === 'quick' ? chipsRef : undefined}>
            {s.rows.map((row) => {
              n += 1; const i = n;
              if (row.kind === 'entry' && row.chip) {
                return (
                  <Chip key={row.entry.id} id={`${uid}-o${i}`} role="option" aria-selected={i === active} aria-pressed={undefined} active={kbd && i === active}
                    className="search__chip" onMouseMove={() => { setActive(i); setKbd(false); }} onClick={() => choose(row)}>
                    <span className="search__chip-label">{row.entry.title}</span>
                  </Chip>
                );
              }
              const Icon = row.kind === 'recent' ? History : ICONS[row.entry.icon ?? ''] ?? Search;
              return (
                <div key={row.kind === 'recent' ? `r:${row.q}` : row.entry.id} id={`${uid}-o${i}`} role="option" aria-selected={i === active}
                  className="search__row" data-active={i === active} onMouseMove={() => setActive(i)} onClick={() => choose(row)}>
                  <Icon className="search__rowicon" aria-hidden="true" />
                  <span className="search__text">
                    <span className="search__title">{row.kind === 'recent' ? row.q : row.entry.title}</span>
                    {row.kind === 'entry' && row.entry.subtitle && <span className="search__sub">{row.entry.subtitle}</span>}
                  </span>
                  {i === active && <CornerDownLeft className="search__enter" aria-hidden="true" />}
                </div>
              );
            })}
            </div>
          </div>
        ))}
      </div>
    </dialog>
  );
}
