import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Check, Plus, ScanBarcode, Snowflake, Sparkles, Store, Refrigerator, Warehouse } from 'lucide-react';
import { Button, Card, CloseButton, Tick, Chip, SwipeRow, SortableStack } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { RanOutChoice } from '../products/RanOutUi.tsx';
import { pantryRanOut } from '../products/ranOut.ts';
import { useLog } from '../../lib/log';
import type { InventoryItem, ShoppingItem } from '../../lib/db/entities.ts';
import { freshness, useSoon } from '../../lib/inventory/freshness.ts';
import { PLACES, type Place } from '../../lib/inventory/shelfLife.ts';
import { isFoodListItem } from '../../lib/inventory/listKind.ts';
import { groupByStore } from '../../lib/inventory/stores.ts';
import { STARTER_USUALS, rankUsuals, type UsualMap } from '../../lib/inventory/usuals.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import { FreshBadge, leftText } from './FreshBadge.tsx';
import { DnaFlagLine } from '../recipes/DnaFlagLine.tsx';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { activeFlags, flagsHit, type DnaFlag } from '../../lib/recipes/dnaFlags.ts';
import ItemSheet from './ItemSheet.tsx';
import { InventoryScan } from './InventoryScan.tsx';
import { addStock, addToList, editStock, loadUsuals, removeFromList, removeStock, tickItem } from './actions.ts';
import { itemLabel } from '../../lib/inventory/names.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import { SuggestedForYou } from './SuggestedForYou.tsx';
import { gotIt as suppGotIt } from '../supplements/actions.ts';
import { createOnShelf, gotIt as productGotIt } from '../products/actions.ts';
import { fullName } from '../products/draft.ts';
import '../scanner/strings.ts';
import './strings.ts';

const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));

/** A supplement entry on the one shopping list (marked `kind`, or an older low-stock entry linked to a supplement stock item). */
const isSupp = (i: ShoppingItem, stock: ReadonlySet<string>) => i.kind === 'supplement' || (!!i.inventoryItemId && stock.has(i.inventoryItemId));
const PLACE_ICON = { fridge: Refrigerator, freezer: Snowflake, pantry: Warehouse } as const;
/** Ticking a list row: food moves to Inventory; a suggested supplement or care product takes its own "Got it" path. */
const bought = (i: ShoppingItem): Promise<void> =>
  i.kind === 'supplement' ? suppGotIt(i) : i.source !== 'suggested' ? tickItem(i) : i.kind === 'skin' || i.kind === 'hair' || i.kind === 'teeth' ? productGotIt(i, (d) => createOnShelf(i.kind as 'skin' | 'hair' | 'teeth', d)) : tickItem(i);
type T = (k: string, o?: Record<string, unknown>) => string;

function ItemRow({ item, today, t, onEdit, onUse, showPlace, active }: { item: InventoryItem; today: string; t: T; onEdit: (i: InventoryItem) => void; onUse: (i: InventoryItem) => void; showPlace?: boolean; active: Set<DnaFlag> }) {
  const f = freshness(item.expiry, today);
  const qty = item.unit === 'pcs' ? (item.quantity > 1 ? t('inv.pcs', { count: item.quantity }) : '') : `${item.quantity} ${item.unit}`;
  return (
    <li data-testid="inv-item" data-state={f.state}>
      <div className="inv-row">
      <button type="button" className="inv-row__main" onClick={() => onEdit(item)} aria-label={`${t('inv.edit')} ${itemLabel(item.name)}`}>
        <span className="inv-row__name">{itemLabel(item.name)}{qty ? ` ${qty}` : ''}</span>
        <span className="inv-row__sub"><FreshBadge state={f.state} /><span>{showPlace && item.location ? `${t(`inv.${item.location}`)} · ` : ''}{leftText(t, f.days)}</span></span>
      </button>
      <Button size="sm" onClick={() => onUse(item)} aria-label={t('inv.useName', { name: itemLabel(item.name) })} data-testid="inv-use"><Check className="nav-icon" aria-hidden="true" />{t('inv.use')}</Button>
      </div>
      <DnaFlagLine flags={flagsHit([{ name: item.name }], active)} testId="inv-dna-flag" />
    </li>
  );
}

export default function InventoryPage() {
  const { t: tr, i18n } = useTranslation();
  const t = tr as unknown as T;
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const today = dayKeyOf(useNow());
  const [params] = useSearchParams();
  const profile = useDnaTargetProfile();
  const active = useMemo(() => activeFlags(profile), [profile]);
  const inv = useLog('inventory');
  const list = useLog('shoppingList');
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [usedItem, setUsedItem] = useState<InventoryItem | null>(null);
  const [scanning, setScanning] = useState(false);
  const [aiScan, setAiScan] = useState(false);
  const [text, setText] = useState('');
  const [listText, setListText] = useState('');
  const [revealed, setRevealed] = useState<string | null>(null);
  const [usuals, setUsuals] = useState<UsualMap>({});
  useEffect(() => { void loadUsuals().then(setUsuals); }, [inv.items.length, list.items.length]);

  const soon = useMemo(() => useSoon(inv.items, today), [inv.items, today]);
  const soonIds = new Set(soon.map((i) => i.id));
  const groups = PLACES.map((p) => ({ place: p, items: inv.items.filter((i) => !soonIds.has(i.id) && ((i.location as Place) ?? 'pantry') === p && i.kind === 'food')
    .sort((a, b) => (a.expiry ?? '9').localeCompare(b.expiry ?? '9') || a.name.localeCompare(b.name)) })).filter((g) => g.items.length);
  const chips = useMemo(() => {
    const learned = rankUsuals(usuals, inv.items.map((i) => i.name));
    return learned.length ? learned : STARTER_USUALS.map((s) => s[lang]).filter((n) => !inv.items.some((i) => i.name.toLowerCase() === n.toLowerCase()));
  }, [usuals, inv.items, lang]);
  const suppStock = useMemo(() => new Set(inv.items.filter((i) => i.kind === 'supplement').map((i) => i.id)), [inv.items]);
  const stores = useMemo(() => groupByStore(list.items.filter((i) => !i.checked && (isFoodListItem(i, suppStock) || i.source === 'suggested' || i.kind === 'supplement' || (!!i.inventoryItemId && suppStock.has(i.inventoryItemId))))), [list.items, suppStock]);
  const count = stores.reduce((n, g) => n + g.items.length, 0);

  const submitStock = (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; void addStock({ name: text }); setText(''); };
  const submitList = (e: React.FormEvent) => { e.preventDefault(); if (!listText.trim()) return; void addToList(listText); setListText(''); };

  return (
    <>
      <SortableStack pageId="inventory" testId="inventory" className="inv" items={[
        { id: 'soon', node: soon.length > 0 ? (
          <Card className="ui-stack" data-slot="1" data-testid="use-soon">
            <div className="ui-card__title">{t('inv.useSoon')}</div>
            <ul className="inv__list">{soon.map((i) => <ItemRow key={i.id} item={i} today={today} t={t} onEdit={setEditing} onUse={setUsedItem} showPlace active={active} />)}</ul>
          </Card>
        ) : null },
        { id: 'add', node: (
        <Card className="ui-stack" data-slot="2" data-testid="inv-add">
          <div className="ui-card__title">{t('inv.addTo')}</div>
          {chips.length > 0 && (
            <div className="ui-chips" data-testid="usuals">
              {chips.map((n) => <Chip key={n} onClick={() => void addStock({ name: n })} data-testid="usual"><Plus className="quick__plus" aria-hidden="true" />{n}</Chip>)}
            </div>
          )}
          <form className="inv__add" onSubmit={submitStock}>
            <input className="ui-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('inv.addPh')} aria-label={t('inv.addTo')} autoComplete="off" data-testid="inv-input" />
            <Button type="submit" disabled={!text.trim()} data-testid="inv-add-btn"><Plus className="nav-icon" aria-hidden="true" />{t('inv.add')}</Button>
          </form>
          <Button block onClick={() => setScanning(true)} data-testid="inv-scan"><ScanBarcode className="nav-icon" aria-hidden="true" />{t('inv.scan')}</Button>
          <Button block onClick={() => setAiScan(true)} data-testid="inv-ai-scan"><Sparkles className="nav-icon" aria-hidden="true" />{t('scanner.btn')}</Button>
        </Card>
        ) },
        { id: 'stock', node: (
        <Card className="ui-stack" data-slot="3" data-testid="stock">
          {groups.length === 0 && soon.length === 0 && <p className="ui-muted inv__none" data-testid="inv-empty">{t('inv.empty')}</p>}
          {groups.map((g) => {
            const Icon = PLACE_ICON[g.place];
            return (
              <section key={g.place} className="inv__group" data-testid={`group-${g.place}`}>
                <h3 className="inv__gtitle"><Icon className="nav-icon" aria-hidden="true" />{t(`inv.${g.place}`)}</h3>
                <ul className="inv__list">{g.items.map((i) => <ItemRow key={i.id} item={i} today={today} t={t} onEdit={setEditing} onUse={setUsedItem} active={active} />)}</ul>
              </section>
            );
          })}
        </Card>
        ) },
        { id: 'shopping', node: (
        <Card className="ui-stack" data-slot="4" data-testid="shopping">
          <div className="ui-card__title">{t('inv.shoppingN', { count })}</div>
          <SuggestedForYou defaultOpen={params.get('suggest') === '1'} />
          <form className="inv__add" onSubmit={submitList}>
            <input className="ui-input" value={listText} onChange={(e) => setListText(e.target.value)} placeholder={t('inv.listPh')} aria-label={t('inv.shopping')} autoComplete="off" data-testid="list-input" />
            <Button type="submit" disabled={!listText.trim()} data-testid="list-add-btn"><Plus className="nav-icon" aria-hidden="true" />{t('inv.add')}</Button>
          </form>
          {count === 0 && <p className="ui-muted inv__none" data-testid="list-empty">{t('inv.listEmpty')}</p>}
          {stores.map((g) => (
            <section key={g.store ?? 'any'} className="inv__group" data-testid="store-group" data-store={g.store ?? ''}>
              <h3 className="inv__store"><Store className="nav-icon" aria-hidden="true" />{g.store ?? t('inv.anyStore')}</h3>
              <ul className="inv__list">
                {g.items.map((i: ShoppingItem) => (
                  <li key={i.id}>
                    <SwipeRow id={i.id} revealed={revealed === i.id} setRevealed={setRevealed} onRemove={() => void removeFromList(i)} label={itemLabel(i.name)} testId="list-item">
                      <div className="inv-tick">
                        <Tick label={t('inv.bought', { name: itemLabel(i.name) })} checked={false} onChange={() => void bought(i)} data-testid="list-tick" />
                        <span className="inv-tick__name">{i.source === 'suggested' ? fullName(i.name, i.product?.brand) : isSupp(i, suppStock) ? suppLabel(i.name) : itemLabel(i.name)}{(i.source === 'suggested' || isSupp(i, suppStock)) && i.note ? <span className="ui-muted"> · {i.note}</span> : null}</span>
                      </div>
                    </SwipeRow>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Card>
        ) },
      ]} />

      <ItemSheet item={editing} onClose={() => setEditing(null)}
        onSave={(i, patch) => { setEditing(null); void editStock(i, patch); }} onRemove={(i) => { setEditing(null); void removeStock(i); }} />
      <Sheet open={!!usedItem} onClose={() => setUsedItem(null)} labelledBy="inv-ranout-title">
        {usedItem && (
          <div className="sheet__body" data-testid="inv-ranout-sheet">
            <div className="sheet__head">
              <h2 id="inv-ranout-title" className="ui-card__title">{t('ranOut.ask', { name: itemLabel(usedItem.name) })}</h2>
              <CloseButton onClick={() => setUsedItem(null)} />
            </div>
            <RanOutChoice onChoose={(c) => { const cur = usedItem; setUsedItem(null); void pantryRanOut(cur, c); }} testId="inv-ranout" />
          </div>
        )}
      </Sheet>
      {scanning && <Suspense fallback={null}><InventoryScan onClose={() => setScanning(false)} /></Suspense>}
      {aiScan && <Suspense fallback={null}><ProductPhotoScannerSheet open hintDomain="food" onClose={() => setAiScan(false)} /></Suspense>}
    </>
  );
}
