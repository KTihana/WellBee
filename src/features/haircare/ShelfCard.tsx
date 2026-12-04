import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, Check, TriangleAlert } from 'lucide-react';
import { Shelf, type ShelfRow } from '../routine/Shelf.tsx';
import type { HairProduct } from '../../lib/db/hair-entities.ts';
import { removeProduct } from './actions.ts';
import { useProductsPanel, type PanelParts } from '../products/ProductsPanel.tsx';
import { buyAgainOf } from '../products/actions.ts';
import { boxOf } from '../../lib/products/storage.ts';
import { byWashOrder } from '../../lib/hair/howTo.ts';
import { hairSub, stateTag } from './labels.ts';
import { hairExpiry } from './expiry.ts';
import type { Hair } from './hooks.ts';
import ProductSheet from './ProductSheet.tsx';
import { SuggestCard } from './SuggestCard.tsx';
import './strings.ts';

/** Expiry badge: icon + word (so it reads without colour). Only for opened products. */
export function ExpiryBadge({ p, today }: { p: HairProduct; today: string }) {
  const { t, i18n } = useTranslation();
  const e = hairExpiry(p, today);
  if (e.status === 'unopened' || !e.on) return null;
  const date = new Date(`${e.on}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { month: 'short', year: 'numeric' });
  const Icon = e.status === 'good' ? Check : e.status === 'soon' ? TriangleAlert : Ban;
  return (
    <span className={`fresh${e.status === 'good' ? '' : e.status === 'soon' ? ' fresh--soon' : ' fresh--today'}`} data-testid="hair-expiry" data-status={e.status}>
      <Icon className="nav-icon" aria-hidden="true" />{t(`hair.shelf.${e.status === 'good' ? 'good' : e.status === 'soon' ? 'soon' : 'expired'}`, { date })}
    </span>
  );
}

/** "My products": the shared shelf list (same component and density as Skin care); each row shows its type and expiry badge. */
export function useHairShelf(hair: Hair): PanelParts {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<{ product: HairProduct | null } | null>(null);
  const rows: ShelfRow[] = byWashOrder(hair.products).map((p) => {
    const e = hairExpiry(p, hair.today);
    return { id: p.id, name: p.name, type: p.type, fridge: boxOf(p.info) === 'fridge', editLabel: t('hair.shelf.edit', { name: p.name }), buy: e.status === 'soon' || e.status === 'expired', sub: <><span>{[hairSub(p, t), stateTag(p, t)].filter(Boolean).join(' \u00b7 ')}</span><ExpiryBadge p={p} today={hair.today} /></> };
  });
  const panel = hair.products.map((p) => ({ id: p.id, name: p.name, type: p.type, info: p.info, sub: [hairSub(p, t), stateTag(p, t)].filter(Boolean).join(' \u00b7 ') }));
  const parts = useProductsPanel({ kind: 'hair', prefix: 'hair', products: panel, remove: (id) => { const p = hair.products.find((x) => x.id === id); if (p) void removeProduct(p); }, edit: (id) => setSheet({ product: hair.products.find((p) => p.id === id) ?? null }),
    after: !hair.loading ? <SuggestCard products={hair.products} heat={hair.heat} /> : null,
    shelf: (h) => (
          <>
          <Shelf prefix="hair" title={t('hair.shelf.title')} boxTitles={{ shelf: t('prod.box.shelf'), fridge: t('prod.box.fridge') }} rows={rows} loading={hair.loading} emptyText={t('hair.shelf.empty')} addLabel={t('hair.shelf.add')} buyLabel={t('hair.shelf.buy')}
            onAdd={h.add} onEdit={h.open} onRemove={h.remove} onBuy={(id) => { const p = hair.products.find((x) => x.id === id); if (p) void buyAgainOf('hair', p.name, p.type, p.info); }} />
          </>
        ) });
  return { ...parts, sheets: <>{parts.sheets}<ProductSheet open={!!sheet} product={sheet?.product ?? null} today={hair.today} onClose={() => setSheet(null)} /></> };
}
