import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Card, SwipeRow, Tick } from '../../components/ui';
import type { ShoppingItem } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import type { CatalogKind } from '../../lib/products/types.ts';
import { fullName } from './draft.ts';
import './strings.ts';

/** The shopping list of Skin care / Hair care: same rows as the Nutrition and Supplements lists (round tick, swipe or hover trash to remove). Tap a name for the product view. */
export function ToBuyCard({ kind, prefix, onAdd, onOpen, onGotIt, onRemove }: {
  kind: CatalogKind; prefix: string; onAdd: () => void; onOpen: (i: ShoppingItem) => void; onGotIt: (i: ShoppingItem) => void; onRemove: (i: ShoppingItem) => void;
}) {
  const { t } = useTranslation();
  const shop = useLog('shoppingList');
  const [revealed, setRevealed] = useState<string | null>(null);
  const items = shop.items.filter((i) => i.kind === kind && !i.checked);
  return (
    <Card className="ui-stack" data-testid={`${prefix}-tobuy`} data-card={`${prefix}-tobuy`}>
      <div className="rt-head">
        <div className="ui-card__title">{t('prod.shoppingN', { count: items.length })}</div>
        <button type="button" className="icon-btn" onClick={onAdd} aria-label={t('prod.addToList')} data-testid={`${prefix}-tobuy-add`}><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      {!shop.loading && items.length === 0 && <p className="ui-muted" data-testid={`${prefix}-tobuy-empty`}>{t('prod.empty2')}</p>}
      <ul className="inv__list">
        {items.map((i) => {
          const label = fullName(i.name, i.product?.brand);
          return (
            <li key={i.id}>
              <SwipeRow id={i.id} revealed={revealed === i.id} setRevealed={setRevealed} onRemove={() => onRemove(i)} label={label} testId={`${prefix}-tobuy-item`}>
                <div className="inv-tick">
                  <Tick label={t('prod.bought', { name: label })} checked={false} onChange={() => onGotIt(i)} data-testid={`${prefix}-tobuy-tick`} />
                  <button type="button" className="inv-tick__name prod-tobuy__name" onClick={() => onOpen(i)} aria-label={t('prod.open', { name: label })} data-testid={`${prefix}-tobuy-open`}>
                    {label}{i.note ? <span className="ui-muted"> · {i.note}</span> : null}
                  </button>
                </div>
              </SwipeRow>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
