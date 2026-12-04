import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import { geneExplainer, geneSourceUrl, mechanismFor, type MechanismMarker } from '../../lib/dna/explain.ts';
import { TARGET_UNIT } from './config.ts';
import { plainFor } from './plain.ts';
import { storyKeyFor } from './story.ts';
import { groupByTopic, type TopicGroup } from './topics.ts';
import './dnaStrings.ts';
import { humanize, markerText } from './text.ts';
import type { ChangeLine, Row } from './view.ts';

export function EvidenceBadge({ level, label }: { level: string; label?: string }) {
  const { t } = useTranslation();
  return <span className={`dna-badge dna-badge--${level}`}>{label ?? t(`dna.evidence.${level}`)}</span>;
}

/** Gene chip: gene name, plus her genotype letters for single-SNP results. */
export function GeneChip({ row }: { row: Row }) {
  const showGt = !row.composite && row.genotype.length <= 3;
  return <span className="dna-gene"><b>{row.gene.replace(/\//g, '/\u200b')}</b>{showGt && <span>{row.genotype}</span>}</span>;
}

/** Inside a Why?: what the gene does and why this variant leads to the result (lib/dna/explain.ts). Renders nothing when there is nothing to say. */
export function GeneNote({ gene, marker }: { gene: string; marker?: MechanismMarker }) {
  const { t, i18n } = useTranslation();
  const what = geneExplainer(gene, i18n.language);
  const why = marker ? mechanismFor(marker, i18n.language) : undefined;
  if (!what && !why) return null;
  return (
    <div className="dna-gene-note">
      {what && <p className="dna-muted"><b>{gene}</b>: {what} <a href={geneSourceUrl(gene)} target="_blank" rel="noopener noreferrer">{t('dna.geneSource')}</a></p>}
      {why && <p className="dna-muted">{why}</p>}
    </div>
  );
}

/** Technical row (gene chip, genotype, rsID, evidence): lives under "Why?" only. */
export function TechRow({ row, onOpen }: { row: Row; onOpen: (id: string) => void }) {
  const { i18n } = useTranslation();
  return (
    <button type="button" className="dna-row" onClick={() => onOpen(row.id)}>
      <GeneChip row={row} />
      <span className="dna-row__body">
        <span className="dna-row__title">{row.label ?? row.genotype}</span>
        {markerText(row, 'interpretation', i18n.language) && <span className="dna-row__text">{markerText(row, 'interpretation', i18n.language)}</span>}
        <span className="dna-row__meta">
          {!row.composite && <span className="dna-rsid">{row.rsids[0]}</span>}
          <EvidenceBadge level={row.evidence} />
        </span>
        <GeneNote gene={row.gene} marker={{ id: row.id, tier: row.tier, sources: row.db?.sources }} />
      </span>
    </button>
  );
}

/** Plain-words headline + one sentence for a result: the curated story entry when there is one, else the per-marker plain copy (plain.*.json). */
export function useRowText(row: Row): { title: string; what?: string; storyKey?: string } {
  const { t, i18n } = useTranslation();
  const storyKey = storyKeyFor(row);
  if (storyKey) return { title: t(`dna.story.items.${storyKey}.title`), what: t(`dna.story.items.${storyKey}.what`, { genes: row.gene }), storyKey };
  const p = plainFor(row, i18n.language);
  if (p) return { title: p.h, what: p.w };
  return { title: row.label ?? row.genotype };
}

/** Results list item: a plain-words headline, one short line and a chevron. Everything technical (genes, genotype, evidence) is in the sheet it opens, under "Why?". */
export function MarkerRow({ row, onOpen }: { row: Row; onOpen: (id: string) => void }) {
  const { title, what } = useRowText(row);
  return (
    <div className="dna-result">
      <button type="button" className="dna-result__main" onClick={() => onOpen(row.id)} data-testid="dna-result">
        <span className="dna-result__text">
          <span className="dna-result__title">{title}</span>
          {what && <span className="dna-result__what">{what}</span>}
        </span>
        <ChevronRight className="dna-icon dna-result__go" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Rows grouped by topic (one row per topic, notable first); "nothing unusual" topics fold into one disclosure at the bottom. */
export function TopicRows({ rows, onOpen, limit, openUsual, more }: { rows: Row[]; onOpen: (id: string) => void; limit?: number; openUsual?: boolean; /** the "Show N more" button: sits right after the notable results, above "Nothing unusual" (which is always last) */ more?: ReactNode }) {
  const { t } = useTranslation();
  const [usualOpen, setUsual] = useState(false);
  const usual = usualOpen || !!openUsual;
  const groups = groupByTopic(rows);
  const notable = groups.filter((g) => g.notable);
  const rest = groups.filter((g) => !g.notable);
  const shown = limit ? notable.slice(0, limit) : notable;
  const line = (g: TopicGroup) => <MarkerRow key={g.topic} row={g.rep} onOpen={onOpen} />;
  return (
    <>
      <div className="dna-rows">{shown.map(line)}</div>
      {more}
      {rest.length > 0 && (
        <>
          <Disclosure open={usual} onToggle={() => setUsual(!usual)} className="dna-usual">{t('dna.short.usual', { count: rest.length })}</Disclosure>
          {usual && <div className="dna-rows">{rest.map(line)}</div>}
        </>
      )}
    </>
  );
}

/** Card whose body folds away. The header is one full-width button (aria-expanded) with a count and a chevron. */
export function Collapsible({ title, count, open, onToggle, children, defaultOpen = false }: {
  title: ReactNode; count?: ReactNode; open?: boolean; onToggle?: (o: boolean) => void; children: ReactNode; defaultOpen?: boolean;
}) {
  const { t } = useTranslation();
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  const id = useId();
  const toggle = () => { const next = !isOpen; setInner(next); onToggle?.(next); };
  return (
    <section className="ui-card dna-fold" data-open={isOpen}>
      <button type="button" className="dna-fold__head" aria-expanded={isOpen} aria-controls={id} onClick={toggle} title={t('common.expand')}>
        <span className="dna-fold__title">{title}</span>
        {count != null && <span className="dna-fold__count">{count}</span>}
        <ChevronDown className="sheet__chev dna-fold__chev" aria-hidden="true" />
      </button>
      <div id={id} className="dna-fold__body" hidden={!isOpen}>{children}</div>
    </section>
  );
}

/** Search params that must survive navigation inside the tab (dev demo + language switches). */
export function useKeepParams() {
  const [params] = useSearchParams();
  return (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v === null) next.delete(k); else next.set(k, v); }
    const s = next.toString();
    return s ? `?${s}` : '';
  };
}

export function MarkerTag({ id, gene }: { id: string; gene: string }) {
  const href = useKeepParams();
  return <Link className="dna-tag" to={{ search: href({ m: id }) }} preventScrollReset>{gene}</Link>;
}

/** Plain-language text of one app change, e.g. "Folate: +100 mcg DFE" or "Prefer: Folate rich legumes". */
export function useDescribe() {
  const { t, i18n } = useTranslation();
  return (l: ChangeLine, bare = false): string => {
    const tail = l.target.split('.').pop() as string;
    if (typeof l.value === 'number') {
      const label = t(`dna.tg.${tail}`, { defaultValue: humanize(tail) });
      const u = TARGET_UNIT[tail] ?? '';
      const mode = l.op === 'add' || l.op === 'min' || l.op === 'max' || l.op === 'set' ? l.op : 'set';
      const v = mode === 'add' ? (l.value > 0 ? `+${l.value}` : `−${Math.abs(l.value)}`) : String(l.value);
      return `${label}: ${t(`dna.num.${mode}`, { v, u }).trim()}`;
    }
    if (l.op === 'set') return `${t(`dna.tg.${tail}`, { defaultValue: humanize(tail) })}: ${l.value}`;
    const key = l.target.replace(/\./g, '_');
    const label = i18n.exists(`dna.lbl.${key}`) ? t(`dna.lbl.${key}`)
      : l.op === 'prefer' || l.op === 'avoid' || l.op === 'suggest' ? t(`dna.lbl.${l.op}`) : null;
    // every slug has a full-sentence text (values.*.json, enforced by a test); humanize() is only a safety net
    const val = i18n.exists(`dna.val.${l.value}`) ? t(`dna.val.${l.value}`) : humanize(String(l.value));
    return bare || !label ? val : `${label}: ${val}`;
  };
}
