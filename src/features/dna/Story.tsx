import { useState } from 'react';
import { ArrowRight, Carrot, Coffee, Droplet, Egg, Eye, Fish, Footprints, Gauge, Heart, Leaf, Milk, Moon, Smile, Sparkles, Star, Sun, Wheat, Wine } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Disclosure, SortableStack } from '../../components/ui';
import './dnaStrings.ts';
import { EvidenceBadge, TechRow } from './parts.tsx';
import { buildStory } from './story.ts';
import type { StoryBucket, StoryItem } from './story.ts';
import type { DnaView } from './view.ts';

const FIRST = 5;
const BUCKET_ICON: Record<StoryBucket, LucideIcon> = { mindful: Heart, strength: Star, fun: Smile };
const KEY_ICON: Record<string, LucideIcon> = {
  mthfr: Leaf, lactose: Milk, lactaseOk: Milk, caffeineSlow: Coffee, caffeineFast: Coffee, coffeeMore: Coffee, vitD: Sun, sun: Sun, iron: Droplet, omega3: Fish,
  choline: Egg, vitA: Carrot, lateMeals: Moon, nightOwl: Moon, salt: Gauge, celiac: Wheat, restlessLegs: Footprints, skinBarrier: Sparkles,
  alcohol: Wine, alcoholTwo: Wine, adh1b: Wine, eyes: Eye, eyesOk: Eye, eyesBrown: Eye, eyesLight: Eye, eyesMixed: Eye, bitterHigh: Leaf, bitterLow: Leaf,
};

function Finding({ item, onOpen }: { item: StoryItem; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const [why, setWhy] = useState(false);
  const base = `dna.story.items.${item.key}`;
  const genes = item.genes.join(', ');
  const hasTip = item.bucket === 'mindful';
  const Icon = KEY_ICON[item.key] ?? BUCKET_ICON[item.bucket];
  return (
    <Card className="dna-finding" data-testid={`story-${item.key}`}>
      <div className="dna-finding__head">
        <span className="dna-finding__icon" aria-hidden="true"><Icon className="dna-icon" /></span>
        <h3 className="dna-finding__title">{t(`${base}.title`)}</h3>
      </div>
      <p className="dna-finding__what">{t(`${base}.what`, { genes })}</p>
      {hasTip && <p className="dna-finding__tip"><ArrowRight className="dna-icon" aria-hidden="true" /><span>{t(`${base}.tip`)}</span></p>}
      {hasTip && item.genes.includes('HBB') && <p className="dna-finding__tip"><ArrowRight className="dna-icon" aria-hidden="true" /><span>{t('dna.short.hbb')}</span></p>}
      <Disclosure open={why} onToggle={() => setWhy(!why)} className="dna-finding__why">{t('dna.short.why')}</Disclosure>
      {why && (
        <div className="dna-finding__tech">
          <div className="dna-rows">{item.rows.map((r) => <TechRow key={r.id} row={r} onOpen={onOpen} />)}</div>
          <div><EvidenceBadge level={item.evidence} /></div>
          {hasTip && item.health && <p className="dna-muted">{t('dna.short.doctor')}</p>}
        </div>
      )}
    </Card>
  );
}

function Group({ id, title, items, onOpen }: { id: string; title: string; items: StoryItem[]; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <section className="dna-group" aria-labelledby={`dna-story-${id}`}>
      <h2 id={`dna-story-${id}`} className="dna-heading">{title}</h2>
      <SortableStack pageId={`dna.short.${id}`} className="dna-cols" items={shown.map((i) => ({ id: i.key, node: <Finding item={i} onOpen={onOpen} /> }))} />
      {shown.length < items.length && (
        <div className="dna-more"><Button size="sm" onClick={() => setAll(true)}>{t('dna.search.more', { n: items.length - shown.length })}</Button></div>
      )}
    </section>
  );
}

/** "In short": what her results mean in plain words, one short card per finding, from the curated texts in story.*.json (offline, no AI). */
export function Story({ view, onOpen }: { view: DnaView; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const s = buildStory(view);
  if (s.empty) return <section className="ui-card"><p className="dna-muted" role="status">{t('dna.short.empty')}</p></section>;
  return (
    <>
      <Group id="mindful" title={t('dna.short.mindful')} items={s.mindful} onOpen={onOpen} />
      <Group id="strengths" title={t('dna.short.strengths')} items={s.strengths} onOpen={onOpen} />
      <Group id="fun" title={t('dna.short.fun')} items={s.fun} onOpen={onOpen} />
    </>
  );
}
