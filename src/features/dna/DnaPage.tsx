import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Info, Search, SlidersHorizontal } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { useSettings } from '../../store/settings';
import { Button, Card, Chip, ClearButton, CloseButton, Disclosure, SectionHeader, Segmented, SortableStack } from '../../components/ui';
import { Changes } from './Changes.tsx';
import { DnaImportButton, DnaImportStatus } from './DnaImport.tsx';
import { MarkerDetail } from './MarkerDetail.tsx';
import { Story } from './Story.tsx';
import { Collapsible, TopicRows } from './parts.tsx';
import { groupByTopic, topicOf } from './topics.ts';
import { SECTION_ORDER } from './config.ts';
import type { SectionId } from './config.ts';
import { useDnaSource } from './useDnaSource.ts';
import type { DnaView, Row } from './view.ts';
import './dna.css';

const GRID = 'page-grid settings-grid settings-flow';
const PAGE = 8;
const PAGE_FILTERED = 20;
const LEVELS = ['strong', 'moderate', 'preliminary'] as const;

function Disclaimer() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <section className="dna-note-line" role="note" aria-label={t('dna.disclaimerTitle')}>
      <div className="dna-note-line__row">
        <Info className="dna-icon" aria-hidden="true" />
        <span>{t('dna.disclaimerShort')} &middot;</span>
        <Disclosure open={open} onToggle={() => setOpen(!open)}>{t('dna.short.why')}</Disclosure>
      </div>
      {open && <p>{t('dna.disclaimer')}</p>}
    </section>
  );
}

/** No DNA yet: one tap to add the raw data file (parsed on the device, stored encrypted with the app PIN). */
function EmptyState({ locked }: { locked: boolean }) {
  const { t } = useTranslation();
  const phase = useDna((s) => s.import.phase);
  const insecure = typeof window !== 'undefined' && window.isSecureContext === false;
  return (
    <SortableStack pageId="dna.empty" className={GRID} items={[{
      id: 'empty',
      node: (
        <section className="ui-card dna-empty" data-testid="dna-empty">
          <h2 className="dna-card-title">{t('dna.empty.title')}</h2>
          <p className="dna-text">{t('dna.empty.text')}</p>
          {locked && !insecure ? <p className="dna-muted">{t('dna.empty.locked')}</p> : (
            <>
              <div className="dna-empty__actions"><DnaImportButton /></div>
              {phase !== 'done' && <DnaImportStatus />}
            </>
          )}
        </section>
      ),
    }]} />
  );
}

interface Filters { q: string; level: string | null; section: SectionId | null }

function FilterSheet({ f, set, onClose }: { f: Filters; set: (n: Partial<Filters>) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const opts = [{ value: 'all', label: t('dna.search.all') }, ...LEVELS.map((l) => ({ value: l as string, label: t(`dna.evidence.${l}`) }))];
  return (
    <dialog ref={ref} className="dna-sheet" aria-labelledby="dna-filter-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dna-sheet__head">
        <h2 id="dna-filter-title" className="dna-sheet__gene">{t('dna.search.filterTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="dna-sheet__body">
        <section className="dna-block">
          <h3 className="dna-block__title">{t('dna.search.evidence')}</h3>
          <Segmented options={opts} value={f.level ?? 'all'} label={t('dna.search.evidence')} onChange={(v) => set({ level: v === 'all' ? null : v })} />
        </section>
        <section className="dna-block">
          <h3 className="dna-block__title">{t('dna.search.section')}</h3>
          <div className="dna-fsheet__chips" role="group" aria-label={t('dna.search.section')}>
            <Chip active={f.section === null} onClick={() => set({ section: null })}>{t('dna.search.allSections')}</Chip>
            {SECTION_ORDER.map((s) => <Chip key={s} active={f.section === s} onClick={() => set({ section: f.section === s ? null : s })}>{t(`dna.sections.${s}`)}</Chip>)}
          </div>
        </section>
        {(f.level || f.section) && <div><Button size="sm" onClick={() => set({ level: null, section: null })}>{t('dna.search.reset')}</Button></div>}
      </div>
    </dialog>
  );
}

function FilterBar({ f, set, count }: { f: Filters; set: (n: Partial<Filters>) => void; count: number }) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState(false);
  const active = (f.level ? 1 : 0) + (f.section ? 1 : 0);
  return (
    <section className="dna-filters" aria-label={t('dna.search.label')}>
      <div className="dna-filters__bar">
        <label className="dna-search">
          <Search className="dna-icon dna-search__icon" aria-hidden="true" />
          <input type="search" className="ui-input dna-search__input" value={f.q} placeholder={t('dna.search.placeholder')} aria-label={t('dna.search.label')}
            onChange={(e) => set({ q: e.target.value })} />
          {f.q && <ClearButton className="dna-search__clear" aria-label={t('dna.search.clear')} onClick={() => set({ q: '' })} />}
        </label>
        <Button className="dna-filters__btn" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal className="nav-icon" aria-hidden="true" />{t('dna.search.filter')}{active > 0 && <> &middot; {active}</>}
        </Button>
      </div>
      {(f.q || f.level || f.section) && <p className="dna-muted" role="status">{t('dna.search.count', { count })}</p>}
      {sheet && <FilterSheet f={f} set={set} onClose={() => setSheet(false)} />}
    </section>
  );
}

function SectionList({ id, rows, filtered, onOpen }: { id: SectionId; rows: Row[]; filtered: boolean; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const [more, setMore] = useState(0);
  const [open, setOpen] = useState<boolean | undefined>(undefined);
  const step = filtered ? PAGE_FILTERED : PAGE;
  const groups = groupByTopic(rows);
  const notable = groups.filter((g) => g.notable).length;
  const limit = step + more;
  return (
    <Collapsible title={t(`dna.sections.${id}`)} count={groups.length} open={filtered ? true : open ?? id === SECTION_ORDER[0]} onToggle={setOpen}>
      <TopicRows rows={rows} onOpen={onOpen} limit={limit} openUsual={filtered}
        more={limit < notable ? <div className="dna-more"><Button size="sm" onClick={() => setMore(more + 20)}>{t('dna.search.more', { n: Math.min(20, notable - limit) })}</Button></div> : undefined} />
    </Collapsible>
  );
}

function Traits({ rows, onOpen }: { rows: Row[]; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const notable = groupByTopic(rows).filter((g) => g.notable).length;
  return (
    <section className="ui-card dna-traits" aria-labelledby="dna-traits">
      <div className="dna-intro">
        <h2 id="dna-traits" className="dna-card-title">{t('dna.traits.title')}</h2>
        <p className="dna-muted">{t('dna.traits.text')}</p>
      </div>
      <TopicRows rows={rows} onOpen={onOpen} limit={all ? undefined : 5}
        more={!all && notable > 5 ? <div className="dna-more"><Button size="sm" onClick={() => setAll(true)}>{t('dna.search.more', { n: notable - 5 })}</Button></div> : undefined} />
    </section>
  );
}

/** "Plain words": one card, six expandable rows. */
function Explainers() {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const items = ['gene', 'snp', 'genotype', 'allele', 'level', 'notDx'];
  return (
    <Card className="dna-plain" data-testid="dna-plain">
      <h2 className="dna-card-title">{t('dna.explain.title')}</h2>
      <ul className="dna-plain__list">
        {items.map((k) => (
          <li key={k}>
            <button type="button" className="dna-plain__head" aria-expanded={openId === k} onClick={() => setOpenId(openId === k ? null : k)} data-testid={`dna-plain-${k}`}>
              <span className="dna-plain__title">{t(`dna.explain.${k}.t`)}</span>
              <ChevronDown className="sheet__chev dna-fold__chev" aria-hidden="true" />
            </button>
            {openId === k && <div className="dna-plain__body"><p className="dna-text">{t(`dna.explain.${k}.b`)}</p></div>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function DnaPage() {
  const { t, i18n } = useTranslation();
  const src = useDnaSource();
  const importDone = useDna((s) => s.import.phase === 'done');
  const [params, setParams] = useSearchParams();
  // `?section=<id>` deep-links a section filter
  const [f, setF] = useState<Filters>(() => {
    const s = params.get('section') as SectionId | null;
    return { q: '', level: null, section: s && SECTION_ORDER.includes(s) ? s : null };
  });
  const q = useDeferredValue(f.q).trim().toLowerCase();
  const setLang = useSettings((s) => s.setLang);
  const lang = params.get('lang');
  // Dev-only language switch for headless screenshots (settings are not persisted on plain http).
  useEffect(() => { if (import.meta.env.DEV && (lang === 'hr' || lang === 'en')) setLang(lang); }, [lang, setLang]);

  const view = src.view;
  const viewParam = params.get('view');
  const changesView = viewParam === 'changes';
  // "In short" is the first tab and the default; a section deep link (`?section=`) lands on Results
  const shortView = !changesView && viewParam !== 'results' && !params.get('section');
  const markerId = params.get('m');
  const open = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('m', id); return n; }, { preventScrollReset: true });
  const close = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('m'); return n; }, { replace: true, preventScrollReset: true });
  const setView = (v: 'short' | 'results' | 'changes') => setParams((p) => { const n = new URLSearchParams(p); if (v === 'short') n.delete('view'); else n.set('view', v); n.delete('m'); n.delete('section'); return n; });

  const filtered = !!(q || f.level || f.section);
  const matches = useMemo(() => {
    if (!view) return new Map<SectionId, Row[]>();
    const tokens = q.split(/\s+/).filter(Boolean);
    const sectionHay = (r: Row) => t(`dna.sections.${r.section}`).toLowerCase();
    const out = new Map<SectionId, Row[]>();
    for (const r of view.rows) {
      if (f.level && r.evidence !== f.level) continue;
      if (f.section && r.section !== f.section) continue;
      if (tokens.length && !tokens.every((k) => r.hay.includes(k) || sectionHay(r).includes(k))) continue;
      out.set(r.section, [...(out.get(r.section) ?? []), r]);
    }
    return out;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, q, f.level, f.section, i18n.language]);

  const selected = view && markerId ? view.byId.get(markerId) : undefined;

  let body;
  if (src.status === 'locked' || src.status === 'none') body = <EmptyState locked={src.status === 'locked'} />;
  else if (src.status === 'error') body = <section className="ui-card"><p className="dna-text" role="alert">{t('dna.empty.error')} {src.error}</p></section>;
  else if (!view || !src.profile) body = <section className="ui-card"><p className="dna-muted" role="status">{t('dna.empty.loading')}</p></section>;
  else {
    const total = [...matches].reduce((n, [, r]) => n + r.length, 0);
    body = (
      <>
        <Segmented className="dna-views" label={t('dna.views.label')} value={changesView ? 'changes' : shortView ? 'short' : 'results'} onChange={setView}
          options={[{ value: 'short', label: t('dna.views.short') }, { value: 'results', label: t('dna.views.results') }, { value: 'changes', label: t('dna.views.changes') }]} />
        {changesView ? <Changes view={view} profile={src.profile} onOpen={open} /> : shortView ? <Story view={view} onOpen={open} /> : (
          <>
            <FilterBar f={f} set={(n) => setF({ ...f, ...n })} count={total} />
            {filtered && total === 0 && <section className="ui-card"><p className="dna-muted" role="status">{t('dna.search.none')}</p></section>}
            <SortableStack pageId="dna.results" className={GRID} testId="dna-results" items={[
              ...SECTION_ORDER.flatMap((s) => {
                const rows = matches.get(s) ?? [];
                if (!rows.length) return [];
                return [{ id: `sec.${s}`, node: s === 'traits' ? <Traits rows={rows} onOpen={open} /> : <SectionList id={s} rows={rows} filtered={filtered} onOpen={open} /> }];
              }),
              ...(!filtered && view.notTested.length > 0 ? [{ id: 'notTested', node: (
                <section className="ui-card dna-traits" aria-labelledby="dna-nt">
                  <div className="dna-intro">
                    <h2 id="dna-nt" className="dna-card-title">{t('dna.notTested.title')}</h2>
                    <p className="dna-muted">{t('dna.notTested.text')}</p>
                  </div>
                  <ul className="dna-list dna-nt">
                    {view.notTested.map((n) => (
                      <li key={n.id}><b>{n.name}</b><span className="dna-muted">{t('dna.notTested.test')}: {n.test}</span></li>
                    ))}
                  </ul>
                </section>) }] : []),
              ...(!filtered ? [{ id: 'plain', node: <Explainers /> }] : []),
            ]} />
          </>
        )}
      </>
    );
  }

  return (
    <>
    <SectionHeader title={t('nav.dna')} />
    <div className="dna-page">
      <Disclaimer />
      {import.meta.env.DEV && src.demo && <div className="dna-demo" role="status">Synthetic demo data (dev only)</div>}
      {importDone && <section className="ui-card"><DnaImportStatus /></section>}
      {body}
      {selected && src.profile && <MarkerDetail key={selected.id} row={selected} profile={src.profile} onClose={close} siblings={view ? view.rows.filter((r) => r.id !== selected.id && topicOf(r) === topicOf(selected)) : []} onOpen={open} />}
    </div>
    </>
  );
}
