import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { Button, RemoveButton } from '../../components/ui';
import type { ProductInfo, ShoppingItem } from '../../lib/db/entities.ts';
import type { CatalogKind } from '../../lib/products/types.ts';
import { addToShelf, createOnShelf, gotIt, removeFromBuy, saveBuyIngredients, saveShelfIngredients } from './actions.ts';
import type { Dest } from './AddProductSheet.tsx';
import { fullName } from './draft.ts';
import ProductView from './ProductView.tsx';
import { ToBuyCard } from './ToBuyCard.tsx';
import { RanOutButton, RanOutChoice } from './RanOutUi.tsx';
import { ranOut } from './ranOut.ts';
import './strings.ts';

const AddProductSheet = lazy(() => import('./AddProductSheet.tsx'));

/** What the panel needs to know about a shelf product (the section maps its own records to this). */
export interface PanelProduct { id: string; name: string; type: string; info?: ProductInfo; /** the type label shown under the name */ sub: string }

interface Props {
  kind: CatalogKind; prefix: string;
  products: readonly PanelProduct[];
  /** the section's shelf card; call `add` for its primary button and `open` for a row tap */
  shelf: (h: { add: () => void; open: (id: string) => void; remove: (id: string) => void }) => ReactNode;
  /** open the section's own edit sheet for a shelf product (dates, patch test, remove) */
  edit: (id: string) => void;
  /** erase a shelf product (the section's own remove, with its toast and Undo) */
  remove: (id: string) => void;
  /** conflicts with the rest of the routine, from the ingredients of a product */
  warnings?: (info: ProductInfo | undefined) => ReactNode;
  /** the section's own extras for a shelf product: facts shown in its view (history) and a button beside Remove and Edit (Teeth: New one today). `close` closes the view. */
  /** a card that comes last, under the shopping list (Suggestions: it loads in after the first paint, so nothing below it can jump) */
  after?: ReactNode;
  shelfExtra?: (id: string, close: () => void) => { details?: ReactNode; actions?: ReactNode };
  /** no shopping list in this panel (the Masks tab: the one list lives in Products) */
  noBuy?: boolean;
  /** the add flow starts with this type (Masks) */
  addType?: string;
}

/**
 * The Products tab of Skin care and Hair care, one component: the shelf (supplied), the shopping list under it, ONE add flow that serves both
 * (brands, scan, photo, typing), and ONE product view with highlighted ingredients for a shelf product or a list entry.
 */
/** The cards of the panel, apart, so a page can put each one in its own movable stack (Skin care and Hair care Products); `sheets` are the dialogs (mount them once). */
export interface PanelParts { shelf: ReactNode; buy: ReactNode; after: ReactNode; sheets: ReactNode }

export function useProductsPanel({ kind, prefix, products, shelf, edit, remove, warnings, shelfExtra, after, noBuy, addType }: Props): PanelParts {
  const { t } = useTranslation();
  const [adding, setAdding] = useState<Dest | null>(null);
  const [view, setView] = useState<{ shelf: string } | { buy: ShoppingItem } | null>(null);
  const p = view && 'shelf' in view ? products.find((x) => x.id === view.shelf) ?? null : null;
  const item = view && 'buy' in view ? view.buy : null;
  const [asking, setAsking] = useState(false);
  const close = () => { setView(null); setAsking(false); };
  const extra = p ? shelfExtra?.(p.id, close) : undefined;
  return {
    shelf: shelf({ add: () => setAdding('shelf'), open: (id) => setView({ shelf: id }), remove }),
    buy: !noBuy && <ToBuyCard kind={kind} prefix={prefix} onAdd={() => setAdding('buy')} onOpen={(i) => setView({ buy: i })} onRemove={(i) => void removeFromBuy(i)}
        onGotIt={(i) => void gotIt(i, (d) => createOnShelf(kind, d))} />,
    after,
    sheets: (
    <>
      {adding && <Suspense fallback={null}><AddProductSheet kind={kind} open defaultTo={adding} type={addType} onClose={() => setAdding(null)} onAddShelf={(d) => addToShelf(kind, d)} /></Suspense>}
      <ProductView kind={kind} open={!!view} onClose={close}
        name={p?.name ?? item?.name ?? ''} type={p?.type ?? item?.product?.type} info={p?.info ?? (item?.product ? { ...item.product } : undefined)} sub={p?.sub}
        onIngredients={(list) => { if (p) void saveShelfIngredients(kind, p.id, p.info, list); else if (item) void saveBuyIngredients(item, list); }}
        details={extra?.details ?? (item?.note || item?.product?.link ? (
          <p className="ui-muted prod-note" data-testid="prod-note">{item.note}{item.note && item.product?.link ? ' · ' : ''}{item.product?.link && /^https?:\/\//.test(item.product.link) ? <a href={item.product.link} target="_blank" rel="noopener noreferrer">{new URL(item.product.link).hostname.replace(/^www\./, '')}</a> : null}</p>
        ) : undefined)}
        warnings={warnings?.(p?.info ?? item?.product)}
        actions={p ? (asking ? <RanOutChoice onChoose={(c) => { close(); void ranOut(kind, p.id, c); }} /> : (
          <>
            <RemoveButton onClick={() => { close(); remove(p.id); }} data-testid="prod-remove" />
            {extra?.actions}
            <Button onClick={() => { close(); edit(p.id); }} data-testid="prod-edit"><Pencil className="nav-icon" aria-hidden="true" />{t('prod.edit')}</Button>
            <RanOutButton onClick={() => setAsking(true)} />
          </>
        )) : item ? (
          <>
            <RemoveButton onClick={() => { close(); void removeFromBuy(item); }} data-testid="prod-remove" />
            <Button variant="primary" className="sheet__save" onClick={() => { close(); void gotIt(item, (d) => createOnShelf(kind, d)); }} data-testid="prod-got-it">{t('prod.boughtBtn')}</Button>
          </>
        ) : undefined} />
    </>
    ),
  };
}

/** The panel as one fragment of cards (Teeth). */
export function ProductsPanel(props: Props) {
  const p = useProductsPanel(props);
  return <>{p.shelf}{p.buy}{p.after}{p.sheets}</>;
}
export { fullName };
