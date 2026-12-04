import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CloseButton, Disclosure, SeeLink } from '../../components/ui';
import type { DnaProfile } from '../../lib/dna/types.ts';
import { MODULE_ROUTE } from './config.ts';
import { commonness, formatPct, genotypeFrequency } from './freq.ts';
import { EvidenceBadge, GeneNote, TechRow, useDescribe, useRowText } from './parts.tsx';
import { markerText, sourceLabel } from './text.ts';
import { changesForMarker } from './view.ts';
import type { Row } from './view.ts';

/** How common her genotype is. null = no usable frequency anywhere: the whole block is then omitted (never a 0 or a guess). */
export function commonFor(row: Row) {
  const pf = row.db?.popFreq;
  if (row.composite || row.copies === undefined || row.genotype.length !== 2 || !pf) return null;
  const eur = commonness(genotypeFrequency(pf.eur, row.copies));
  const world = commonness(genotypeFrequency(pf.global, row.copies));
  return eur || world ? { eur, world } : null;
}

/** Marker detail: bottom sheet on phone, floating side panel on desktop (CSS), native <dialog> for focus trap + Esc. */
export function MarkerDetail({ row, profile, onClose, siblings = [], onOpen }: { row: Row; profile: DnaProfile; onClose: () => void; /** the other markers behind the same topic */ siblings?: Row[]; onOpen?: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const describe = useDescribe();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const common = commonFor(row);
  const changes = changesForMarker(profile, row.id);
  const interp = markerText(row, 'interpretation', lang);
  const caveat = markerText(row, 'caveat', lang);
  const variant = markerText(row.db, 'variant', lang);
  const sources = (row.db?.sources ?? []).filter((s, i, a) => a.findIndex((x) => x.label === s.label) === i);
  const row2 = (label: string, v: string | null) => v && <div className="dna-common__row"><span>{label}</span><b>{v}</b></div>;
  const fmt = (c: { pct: number; oneIn: number } | null) => c && `${formatPct(c.pct)} (${t('dna.detail.oneIn', { n: c.oneIn })})`;

  const { title, what, storyKey } = useRowText(row);
  const tipKey = storyKey && i18n.exists(`dna.story.items.${storyKey}.tip`) ? `dna.story.items.${storyKey}.tip` : null;
  const [why, setWhy] = useState(false);

  return (
    <dialog ref={ref} className="dna-sheet" aria-labelledby="dna-sheet-title" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dna-sheet__head">
        <h2 id="dna-sheet-title" className="dna-sheet__title">{title}</h2>
        <CloseButton onClick={onClose} />
      </div>

      <div className="dna-sheet__body">
        {what && <p className="dna-finding__what">{what}</p>}
        {tipKey && <p className="dna-finding__tip"><ArrowRight className="dna-icon" aria-hidden="true" /><span>{t(tipKey)}</span></p>}

        {changes.length > 0 && (
          <section className="dna-block">
            <h3 className="dna-block__title">{t('dna.detail.changes')}</h3>
            <ul className="dna-list">
              {changes.map((c) => {
                const to = MODULE_ROUTE[c.module];
                const mod = t(`dna.modules.${c.module}`);
                return (
                  <li key={c.key} className="dna-change">
                    <span>{describe(c)}</span>
                    {to ? <SeeLink to={to}>{mod}</SeeLink> : <span className="ui-muted">{mod}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div><Disclosure open={why} onToggle={() => setWhy(!why)} className="dna-finding__why">{t('dna.short.why')}</Disclosure></div>
        {why && (
          <>
            <section className="dna-block">
              <h3 className="dna-block__title">{t('dna.detail.genotype')}</h3>
              <div className="dna-genotype">
                <span className="dna-gene dna-gene--wide"><b>{row.composite ? (markerText(row, 'label', lang) ?? row.genotype) : row.genotype}</b></span>
                <span>{row.gene}{!row.composite && ` · ${row.rsids[0]}`}</span>
                {row.copies !== undefined && !row.composite && <span className="ui-muted">{t('dna.detail.copies', { count: row.copies })}</span>}
              </div>
              {variant && <p className="dna-muted">{t('dna.detail.variant')}: {variant}</p>}
              <GeneNote gene={row.gene} marker={{ id: row.id, tier: row.tier, sources: row.db?.sources }} />
            </section>

            {siblings.length > 0 && onOpen && (
              <section className="dna-block">
                <h3 className="dna-block__title">{t('dna.short.basedOn', { count: siblings.length + 1 })}</h3>
                <div className="dna-rows">{siblings.map((r) => <TechRow key={r.id} row={r} onOpen={onOpen} />)}</div>
              </section>
            )}

            <section className="dna-block">
              <h3 className="dna-block__title">{t('dna.detail.evidence')}</h3>
              <div><EvidenceBadge level={row.evidence} /></div>
              {caveat && <p className="dna-text"><b>{t('dna.detail.caveat')}: </b>{caveat}</p>}
            </section>

            {interp && (
              <section className="dna-block">
                <h3 className="dna-block__title">{t('dna.detail.science')}</h3>
                <p className="dna-text">{interp}</p>
                {row.majority && (row.copies ?? 0) >= 1 && <p className="dna-note">{t('dna.detail.majority')}</p>}
              </section>
            )}

            {common && (
              <section className="dna-block">
                <h3 className="dna-block__title">{t('dna.detail.common')}</h3>
                <div className="dna-common">
                  {row2(t('dna.detail.europe'), fmt(common.eur))}
                  {row2(t('dna.detail.world'), fmt(common.world))}
                </div>
                <p className="dna-muted">{t('dna.detail.commonNote')}</p>
              </section>
            )}

            {sources.length > 0 && (
              <section className="dna-block">
                <h3 className="dna-block__title">{t('dna.detail.sources')}</h3>
                <ul className="dna-list dna-sources">
                  {sources.map((s) => (
                    <li key={s.label}>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{sourceLabel(s.label, row.db, lang)}</a> : <span>{sourceLabel(s.label, row.db, lang)}</span>}</li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
