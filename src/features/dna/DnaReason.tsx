import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import { geneExplainer, geneSourceUrl } from '../../lib/dna/explain.ts';
import type { DnaRec } from '../../lib/dna/recommend.ts';
import { itemsFromRecs, type ReasonItem } from './reasonItems.ts';
import { EvidenceBadge } from './parts.tsx';
import { isTypical, plainFor } from './plain.ts';
import { reasonPath } from './reasons.ts';
import { useDnaTargetProfile } from './useDnaTargets.ts';
import './badgeStrings.ts';
import './dnaStrings.ts';
import './reasonStrings.ts';
import './why.css';

type Evidence = 'strong' | 'moderate' | 'preliminary';
export { itemsFromRecs, type ReasonItem };
const RANK: Record<Evidence, number> = { preliminary: 0, moderate: 1, strong: 2 };
const MAX = 3;

/**
 * The ONE DNA reason block inside every "Why?": per marker the gene and what it does, what her result means in plain words,
 * what it changes on this screen, how sure (evidence chip), rsID/genotype as small text and the sources. Strongest first, 3 then "Show N more".
 * No profile or no items -> nothing. Preliminary markers are labelled "Early evidence" and never change anything.
 */
export function DnaReason({ items, early = false, showChange = true }: { items: ReasonItem[]; early?: boolean; /** false when the screen already states the recommendation right above */ showChange?: boolean }) {
  const { t, i18n } = useTranslation();
  const profile = useDnaTargetProfile();
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const sorted = items.map((i, k) => ({ i, k })).sort((a, b) => RANK[b.i.evidence] - RANK[a.i.evidence] || a.k - b.k).map((x) => x.i);
  const lang = i18n.language;

  const resolve = (it: ReasonItem) => {
    const c = profile?.contributions.find((x) => (it.markerId ? x.markerId === it.markerId : x.trace.gene === it.gene && x.trace.genotype === it.genotype));
    const id = it.markerId ?? c?.markerId;
    const row = { id: id ?? '', composite: c?.trace.copies === undefined, copies: c?.trace.copies, genotype: it.genotype };
    const result = id && !isTypical(row) ? plainFor(row, lang)?.w : undefined; // "nothing unusual" would contradict the recommendation
    let change = it.change;
    if (!change && showChange && it.rec) {
      const has = (k: string) => i18n.exists(`dna.chg.${k}`);
      const path = reasonPath(it.rec.target, id ? [id] : [], has);
      const numeric = typeof it.rec.value === 'number';
      const val = i18n.exists(`dna.val.${it.rec.value}`) ? t(`dna.val.${it.rec.value}`) : undefined;
      change = numeric ? (path ? t(`dna.chg.${path}`) : undefined) : val ?? (path ? t(`dna.chg.${path}`) : undefined);
    }
    return { id, result, change, rsid: it.rsid ?? c?.trace.rsids[0] };
  };

  // markers of the same gene that say the same thing (same result and change) are ONE block; the extra rsIDs sit in its small text
  const groups: { it: ReasonItem; r: ReturnType<typeof resolve>; extra: string[] }[] = [];
  for (const it of sorted) {
    const r = resolve(it);
    const same = groups.find((g) => g.it.gene === it.gene && g.r.result === r.result && g.r.change === r.change);
    if (same) { if (r.rsid) same.extra.push(r.rsid); } else groups.push({ it, r, extra: [] });
  }
  const shown = all ? groups : groups.slice(0, MAX);

  return (
    <div className="dna-reason" data-testid="dna-reason" data-early={early || undefined}>
      {early && <p className="dna-reason__early">{t('dna.reason.early')}</p>}
      {shown.map(({ it, r, extra }) => {
        const what = geneExplainer(it.gene, lang);
        const links = (it.sources ?? []).filter((s) => s.url).slice(0, 1);
        const tech = [[r.rsid, ...extra].filter(Boolean).join(', '), it.genotype.length <= 3 || !r.rsid ? it.genotype : undefined].filter(Boolean).join(' · ');
        return (
          <div key={`${it.markerId ?? it.gene}|${it.genotype}`} className="dna-reason__item" data-testid="dna-reason-item">
            <p>{r.id ? <Link to={`/dna?m=${encodeURIComponent(r.id)}`}><b>{it.gene}</b></Link> : <b>{it.gene}</b>}{what ? ` · ${what}` : ''}</p>
            {r.result && <p data-testid="dna-reason-result">{r.result}</p>}
            {r.change && <p data-testid="dna-reason-change"><b>{t('dna.reason.changes')}:</b> {r.change}</p>}
            <p className="dna-reason__meta">
              <EvidenceBadge level={it.evidence} label={it.evidenceLabel ?? (early ? t('dna.evidence.preliminary') : undefined)} />
              {tech && <span>{tech}</span>}
              {links.length ? links.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener" lang="en" data-i18n-skip>{s.label}</a>)
                : <a href={geneSourceUrl(it.gene)} target="_blank" rel="noreferrer noopener">{t('dna.geneSource')}</a>}
            </p>
          </div>
        );
      })}
      {groups.length > MAX && <Disclosure open={all} onToggle={() => setAll(!all)} className="dna-reason__more" testId="dna-reason-more">{all ? t('dna.reason.less') : t('dna.reason.more', { count: groups.length - MAX })}</Disclosure>}
    </div>
  );
}

/** DnaReason for a list of recommendations (the common case). */
export function RecReason({ recs, early = false, showChange = true }: { recs: DnaRec[]; early?: boolean; showChange?: boolean }) {
  return <DnaReason items={itemsFromRecs(recs, early)} early={early} showChange={showChange} />;
}
