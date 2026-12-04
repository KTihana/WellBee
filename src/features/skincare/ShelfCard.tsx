import { byRoutineOrder } from '../../lib/skin/catalog.ts';
import { spfNote, typeIsObvious } from '../../lib/products/obvious.ts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, Check, FlaskConical, TriangleAlert } from 'lucide-react';
import { Shelf, type ShelfRow } from '../routine/Shelf.tsx';
import type { SkinProduct } from '../../lib/db/entities.ts';
import { boxOf } from '../../lib/products/storage.ts';
import { expiryOf } from '../../lib/skin/expiry.ts';
import { spfTextOf } from '../../lib/skin/spf.ts';
import { patchState } from '../../lib/skin/patch.ts';
import { removeProduct } from './actions.ts';
import { useProductsPanel, type PanelParts } from '../products/ProductsPanel.tsx';
import { buyAgainOf } from '../products/actions.ts';
import { SkinWarnings } from '../products/SkinWarnings.tsx';
import type { Skin } from './hooks.ts';
import ProductSheet from './ProductSheet.tsx';
import { SuggestCard } from './SuggestCard.tsx';
import './strings.ts';

/** Expiry badge: icon + word (so it reads without colour). Only for opened products. */
export function ExpiryBadge({ p, today }: { p: SkinProduct; today: string }) {
  const { t, i18n } = useTranslation();
  const e = expiryOf(p, today);
  if (e.status === 'unopened' || !e.on) return null;
  const date = new Date(`${e.on}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { month: 'short', year: 'numeric' });
  const Icon = e.status === 'good' ? Check : e.status === 'soon' ? TriangleAlert : Ban;
  return (
    <span className={`fresh${e.status === 'good' ? '' : e.status === 'soon' ? ' fresh--soon' : ' fresh--today'}`} data-testid="skin-expiry" data-status={e.status}>
      <Icon className="nav-icon" aria-hidden="true" />{t(`skin.shelf.${e.status === 'good' ? 'good' : e.status === 'soon' ? 'soon' : 'expired'}`, { date })}
    </span>
  );
}

const typeKeyOf = (p: { type: string; area?: string }): string => (p.area ? `skin.addon.${p.area}` : `skin.type.${p.type}`);

/** "My products": the shared shelf list; each row shows its type, expiry badge and patch-test state. */
export function useSkinShelf(skin: Skin): PanelParts {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<{ product: SkinProduct | null } | null>(null);
  const rows: ShelfRow[] = byRoutineOrder(skin.products).map((p) => {
    const e = expiryOf(p, skin.today);
    const ps = patchState(p, skin.today);
    return {
      id: p.id, name: p.name, type: p.type, fridge: boxOf(p.info) === 'fridge', editLabel: t('skin.shelf.edit', { name: p.name }), buy: e.status === 'soon' || e.status === 'expired',
      sub: <><span>{(p.type === 'spf' && spfNote(p.name, spfTextOf(p))) || [typeIsObvious(p.name, typeKeyOf(p)) ? '' : t(typeKeyOf(p)), spfNote(p.name, spfTextOf(p))].filter(Boolean).join(' \u00b7 ')}</span><ExpiryBadge p={p} today={skin.today} />{(ps.state === 'testing' || ps.state === 'buildup') && <span className="fresh" data-testid="skin-patch-badge" data-state={ps.state}><FlaskConical className="nav-icon" aria-hidden="true" />{ps.state === 'testing' ? t('skin.patch.badge', { n: ps.day }) : t('skin.patch.build')}</span>}</>,
    };
  });
  const panel = skin.products.map((p) => ({ id: p.id, name: p.name, type: p.type, info: p.info, sub: typeIsObvious(p.name, typeKeyOf(p)) ? '' : t(typeKeyOf(p)) }));
  const parts = useProductsPanel({ kind: 'skin', prefix: 'skin', products: panel, remove: (id) => { const p = skin.products.find((x) => x.id === id); if (p) void removeProduct(p); }, edit: (id) => setSheet({ product: skin.products.find((p) => p.id === id) ?? null }),
    warnings: (info) => <SkinWarnings info={info} shelf={skin.products} pregnancy={skin.pregnancy} />,
    after: !skin.loading ? <SuggestCard products={skin.products} pregnancy={skin.pregnancy} /> : null,
    shelf: (h) => (
          <>
          <Shelf prefix="skin" title={t('skin.shelf.title')} boxTitles={{ shelf: t('prod.box.shelf'), fridge: t('prod.box.fridge') }} rows={rows} loading={skin.loading} emptyText={t('skin.shelf.empty')} addLabel={t('skin.shelf.add')} buyLabel={t('skin.shelf.buy')}
            onAdd={h.add} onEdit={h.open} onRemove={h.remove} onBuy={(id) => { const p = skin.products.find((x) => x.id === id); if (p) void buyAgainOf('skin', p.name, p.type, p.info); }} />
          </>
        ) });
  return { ...parts, sheets: <>{parts.sheets}<ProductSheet open={!!sheet} product={sheet?.product ?? null} today={skin.today} onClose={() => setSheet(null)} /></> };
}
