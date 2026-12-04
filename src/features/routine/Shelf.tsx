import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Plus, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, SwipeRow } from '../../components/ui';

export interface ShelfRow { id: string; name: string; /** the type, expiry and other small facts */ sub: ReactNode; /** name decoration (a star) */ mark?: ReactNode; /** show "Buy again" */ buy?: boolean; editLabel: string; type: string; /** the fridge box (absent = shelf) */ fridge?: boolean; /** the row's one primary action, beside the chevron (Masks: Used tonight) */ action?: ReactNode }

/**
 * "My products": the ONE shelf list of Skin care and Hair care (compact, content-sized rows: name, small facts, chevron). A single primary "Add product" button opens the
 * add flow (`onAdd`); tapping a row opens it for editing (`onEdit`). Same component, same density in both sections.
 */
export function Shelf({ prefix, title, rows, loading, emptyText, addLabel, buyLabel, onAdd, onEdit, onBuy, onRemove, boxTitles, children }: {
  prefix: string; title: string; rows: readonly ShelfRow[]; loading: boolean; emptyText: string; addLabel: string; buyLabel: string;
  onAdd: () => void; onEdit: (id: string) => void; onBuy: (id: string) => void;
  /** erase a product: swipe on touch, trash on hover (desktop), Delete key; the caller shows the removed toast with Undo */
  onRemove?: (id: string) => void;
  /** the two boxes' names; the Fridge box shows only once something is in it */
  boxTitles?: { shelf: string; fridge: string }; children?: ReactNode;
}) {
  useTranslation();
  const [revealed, setRevealed] = useState<string | null>(null);
  const shelfRows = rows.filter((r) => !r.fridge);
  const fridgeRows = rows.filter((r) => r.fridge);
  const renderList = (list: readonly ShelfRow[]) => (
    <ul className="rt-shelf__list">
      {list.map((r) => {
        const row = (
          <div className="rt-shelf__inner">
            <button type="button" className="rt-shelf__main" onClick={() => onEdit(r.id)} aria-label={r.editLabel} data-testid={`${prefix}-product-edit`}>
              <span className="rt-shelf__text">
                <span className="rt-shelf__name">{r.name}{r.mark}</span>
                <span className="rt-shelf__sub">{r.sub}</span>
              </span>
              <ChevronRight className="nav-icon rt-shelf__go" aria-hidden="true" />
            </button>
            {r.action}
            {r.buy && <Button size="sm" onClick={() => onBuy(r.id)} data-testid={`${prefix}-buy`}><ShoppingCart className="nav-icon" aria-hidden="true" />{buyLabel}</Button>}
          </div>
        );
        return (
          <li key={r.id} className="rt-shelf__row" data-testid={`${prefix}-product`} data-type={r.type}>
            {onRemove ? <SwipeRow id={r.id} revealed={revealed === r.id} setRevealed={setRevealed} onRemove={() => onRemove(r.id)} label={r.name} testId={`${prefix}-product-swipe`}>{row}</SwipeRow> : row}
          </li>
        );
      })}
    </ul>
  
  );
  return (
    <Card className="rt-shelf ui-stack" data-testid={`${prefix}-shelf`} data-card={`${prefix}-shelf`}>
      <div className="rt-head">
        <div className="ui-card__title">{title}</div>
        <Button size="sm" variant="primary" onClick={onAdd} data-testid={`${prefix}-add`}><Plus className="nav-icon" aria-hidden="true" />{addLabel}</Button>
      </div>
      {!loading && rows.length === 0 && <p className="ui-muted" data-testid={`${prefix}-empty`}>{emptyText}</p>}
      {boxTitles && fridgeRows.length > 0 && <div className="prod-eyebrow" data-testid={`${prefix}-box-shelf`}>{boxTitles.shelf}</div>}
      {shelfRows.length > 0 && renderList(shelfRows)}
      {boxTitles && fridgeRows.length > 0 && (
        <>
          <div className="prod-eyebrow" data-testid={`${prefix}-box-fridge`}>{boxTitles.fridge}</div>
          {renderList(fridgeRows)}
        </>
      )}
      {children}
    </Card>
  );
}
