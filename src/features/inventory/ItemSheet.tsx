import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Button, CloseButton, Segmented, RemoveButton } from '../../components/ui';
import type { InventoryItem } from '../../lib/db/entities.ts';
import { PLACES, type Place } from '../../lib/inventory/shelfLife.ts';
import { itemLabel } from '../../lib/inventory/names.ts';
import { RanOutButton, RanOutChoice } from '../products/RanOutUi.tsx';
import { pantryRanOut } from '../products/ranOut.ts';
import './strings.ts';

interface Props { item: InventoryItem | null; onClose: () => void; onSave: (item: InventoryItem, patch: Partial<InventoryItem>) => void; onRemove: (item: InventoryItem) => void }

/** Optional edit behind a row: how many, where it lives, use-by date. */
export default function ItemSheet({ item, onClose, onSave, onRemove }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="inv-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) onClose(); }} data-testid="inv-sheet">
      {item && <Form key={item.id} item={item} onClose={onClose} onSave={onSave} onRemove={onRemove} />}
    </dialog>
  );
}

function Form({ item, onClose, onSave, onRemove }: Omit<Props, 'item'> & { item: InventoryItem }) {
  const { t } = useTranslation();
  const uid = useId();
  const [qty, setQty] = useState(item.quantity);
  const [loc, setLoc] = useState<Place>((item.location as Place) ?? 'pantry');
  const [expiry, setExpiry] = useState(item.expiry ?? '');
  const counted = item.unit === 'pcs';
  const [asking, setAsking] = useState(false);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    onSave(item, { quantity: qty, location: loc, expiry: expiry || undefined });
  };
  return (
    <form className="sheet__body" onSubmit={submit}>
      <div className="sheet__head">
        <h2 id="inv-title" className="ui-card__title entry-form__title">{itemLabel(item.name)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {counted && (
        <div className="field">
          <span className="field__label">{t('inv.quantity')}</span>
          <div className="stepper" role="group" aria-label={t('inv.quantity')}>
            <button type="button" className="stepper__btn" aria-label="-1" disabled={qty <= 1} onClick={() => setQty(Math.max(1, qty - 1))} data-testid="inv-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
            <span className="stepper__val" data-testid="inv-qty" style={{ display: 'grid', placeItems: 'center' }}>{qty}</span>
            <button type="button" className="stepper__btn" aria-label="+1" disabled={qty >= 99} onClick={() => setQty(Math.min(99, qty + 1))} data-testid="inv-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
          </div>
        </div>
      )}
      <div className="field">
        <span className="field__label" id={`${uid}-w`}>{t('inv.where')}</span>
        <Segmented labelledBy={`${uid}-w`} value={loc} onChange={setLoc} options={PLACES.map((p) => ({ value: p, label: t(`inv.${p}`), testId: `inv-loc-${p}` }))} />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-d`} className="field__label">{t('inv.day')}</label>
        <input id={`${uid}-d`} className="ui-input field__input" type="date" value={expiry} onChange={(ev) => setExpiry(ev.target.value)} data-testid="inv-expiry" />
      </div>
      {asking ? <RanOutChoice onChoose={(c) => { onClose(); void pantryRanOut(item, c); }} /> : (
        <div className="sheet__actions">
          <RemoveButton onClick={() => onRemove(item)} data-testid="inv-remove" />
          {item.kind === 'food' && <RanOutButton onClick={() => setAsking(true)} />}
          <Button type="submit" variant="primary" className="sheet__save" data-testid="inv-save">{t('inv.save')}</Button>
        </div>
      )}
    </form>
  );
}
