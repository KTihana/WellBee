import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HairProduct } from '../../lib/db/hair-entities.ts';
import { hairGaps, type HairGapId } from '../../lib/hair/recommend.ts';
import { loadCatalog } from '../../lib/products/catalog.ts';
import type { Catalog } from '../../lib/products/types.ts';
import { matches } from '../../lib/skin/recommend.ts';
import { SuggestCard as Card, type SuggestItem } from '../products/SuggestCard.tsx';
import { hiddenSuggestions, hideSuggestion } from '../skincare/recStore.ts';
import './recStrings.ts';

const TIPS = { label: 'AAD: tips for healthy hair', url: 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips' };
const STYLING = { label: 'AAD: hair styling without damage', url: 'https://www.aad.org/styling-without-damage' };
export const SOURCES: Record<HairGapId, { label: string; url: string }[]> = { noShampoo: [TIPS], noConditioner: [TIPS], noHeat: [STYLING] };

/** Hair care > Products: shampoo, conditioner, and a heat protectant when she uses heat tools; each with matching catalog products. */
export function SuggestCard({ products, heat }: { products: readonly HairProduct[]; heat: boolean }) {
  const { t } = useTranslation();
  const [cat, setCat] = useState<Catalog | null>(null);
  const [hidden, setHidden] = useState(() => hiddenSuggestions('hair'));
  useEffect(() => { let on = true; void loadCatalog('hair').then((c) => { if (on) setCat(c); }).catch(() => undefined); return () => { on = false; }; }, []);
  const items: SuggestItem[] = useMemo(() => (cat ? hairGaps({ products, heat, dismissed: hidden }).map((g) => ({
    id: g.id, type: g.type, line: t(`hair.rec.line.${g.id}`), because: t(`hair.rec.because.${g.id}`), sources: SOURCES[g.id], products: matches(g, cat.products, products),
  })) : []), [cat, products, heat, hidden, t]);
  if (!cat) return null;
  return <Card kind="hair" prefix="hair" items={items} onHide={(id) => setHidden(hideSuggestion(id, 'hair'))} />;
}
