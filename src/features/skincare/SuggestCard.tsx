import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SkinProduct } from '../../lib/db/entities.ts';
import { loadCatalog } from '../../lib/products/catalog.ts';
import type { Catalog } from '../../lib/products/types.ts';
import { gaps, matches, type GapId } from '../../lib/skin/recommend.ts';
import { useProfile } from '../setup/profileStore.ts';
import { SuggestCard as Card, type SuggestItem } from '../products/SuggestCard.tsx';
import { hiddenSuggestions, hideSuggestion } from './recStore.ts';
import './recStrings.ts';

const NHS = { label: 'NHS: sunscreen and sun safety', url: 'https://www.nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety/' };
const ORDER = { label: 'AAD: product order', url: 'https://www.aad.org/public/everyday-care/skin-care-basics/care/apply-skin-care-certain-order' };
const DRY = { label: 'AAD: dry skin tips', url: 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin' };
export const SOURCES: Record<GapId, { label: string; url: string }[]> = { noSpf: [NHS], lowSpf: [NHS], noCleanser: [ORDER], noMoisturiser: [ORDER, DRY] };

/** Skincare > Products: what the shelf lacks (run on this device), at most three, each with matching catalog products. One quiet line when nothing is missing. */
export function SuggestCard({ products, pregnancy }: { products: readonly SkinProduct[]; pregnancy: 'off' | 'trying' | 'pregnant' }) {
  const { t } = useTranslation();
  const skinType = useProfile((s) => s.profile?.skinType);
  const [cat, setCat] = useState<Catalog | null>(null);
  const [hidden, setHidden] = useState(() => hiddenSuggestions('skin'));
  useEffect(() => { let on = true; void loadCatalog('skin').then((c) => { if (on) setCat(c); }).catch(() => undefined); return () => { on = false; }; }, []);
  const items: SuggestItem[] = useMemo(() => (cat ? gaps({ products, skinType, dismissed: hidden }).map((s) => ({
    id: s.id, type: s.type, line: t(`skin.rec.line.${s.id === 'noMoisturiser' && s.dry ? 'noMoisturiserDry' : s.id}`), because: t(`skin.rec.because.${s.id}`), sources: SOURCES[s.id], products: matches(s, cat.products, products, pregnancy),
  })) : []), [cat, products, skinType, hidden, pregnancy, t]);
  if (!cat || items.length === 0) return null;
  return <Card kind="skin" prefix="skin" items={items} onHide={(id) => setHidden(hideSuggestion(id, 'skin'))} />;
}
