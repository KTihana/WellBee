import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TeethProduct } from '../../lib/db/teeth-entities.ts';
import { loadCatalog } from '../../lib/products/catalog.ts';
import type { Catalog } from '../../lib/products/types.ts';
import { matches } from '../../lib/skin/recommend.ts';
import { teethGaps, type TeethGapId } from '../../lib/teethRecommend.ts';
import { GUIDE } from './guide.ts';
import { SuggestCard as Card, type SuggestItem } from '../products/SuggestCard.tsx';
import { hiddenSuggestions, hideSuggestion } from '../skincare/recStore.ts';
import './recStrings.ts';

const GUIDE_OF: Record<TeethGapId, string> = { noPaste: 'paste', noBetween: 'between', noScraper: 'tongue' };
export const sourcesOf = (id: TeethGapId) => (GUIDE.find((g) => g.id === GUIDE_OF[id])?.sources ?? []).map((s) => ({ label: s.label, url: s.url }));

/** Teeth > Products: toothpaste, something between the teeth, a tongue scraper; each with matching catalog products and the Guide's sources. */
export function SuggestCard({ products }: { products: readonly TeethProduct[] }) {
  const { t } = useTranslation();
  const [cat, setCat] = useState<Catalog | null>(null);
  const [hidden, setHidden] = useState(() => hiddenSuggestions('teeth'));
  useEffect(() => { let on = true; void loadCatalog('teeth').then((c) => { if (on) setCat(c); }).catch(() => undefined); return () => { on = false; }; }, []);
  const items: SuggestItem[] = useMemo(() => (cat ? teethGaps({ products, dismissed: hidden }).map((g) => ({
    id: g.id, type: g.type, line: t(`teeth.rec.line.${g.id}`), because: t(`teeth.rec.because.${g.id}`), sources: sourcesOf(g.id), products: matches(g, cat.products, products),
  })) : []), [cat, products, hidden, t]);
  if (!cat) return null;
  return <Card kind="teeth" prefix="teeth" items={items} onHide={(id) => setHidden(hideSuggestion(id, 'teeth'))} />;
}
