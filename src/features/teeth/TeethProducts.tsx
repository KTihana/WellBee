import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, Check, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button, Chip, SortableStack, CloseButton, RemoveButton, StartedField } from '../../components/ui';
import { splitStart, startWhenOf, type StartWhen } from '../../lib/approxDate.ts';
import type { TeethProduct, TeethProductType } from '../../lib/db/teeth-entities.ts';
import { ageDays, avgIntervalDays, brushDue, monthsOf, replacementDates } from '../../lib/teeth.ts';
import { dayText } from '../pdf/header.ts';
import { INTERDENTAL_SIZES, TEETH_TYPES, sizeLabel } from '../../lib/teethCatalog.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { buyAgainOf } from '../products/actions.ts';
import { fullName } from '../products/draft.ts';
import { loadCatalog } from '../../lib/products/catalog.ts';
import { useProductsPanel } from '../products/ProductsPanel.tsx';
import { Shelf, type ShelfRow } from '../routine/Shelf.tsx';
import { newOneToday, removeProduct, saveProduct } from './actions.ts';
import type { Teeth } from './data.ts';
import { sinceOf } from './rows.ts';
import './strings.ts';

import { SuggestCard } from './SuggestCard.tsx';
const dayOf = sinceOf;

/** A brush or head gets the replacement reminder: icon and words, so it reads without colour. */
function HeadBadge({ p, today }: { p: TeethProduct; today: string }) {
  const { t, i18n } = useTranslation();
  if (p.type !== 'brush') return null;
  const d = brushDue(dayOf(p), today);
  if (!d.on) return null;
  const date = new Date(`${d.on}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'short' });
  const Icon = d.status === 'ok' ? Check : d.status === 'due' ? Ban : TriangleAlert;
  return <span className={`fresh${d.status === 'ok' ? '' : ' fresh--today'}`} data-testid="teeth-head" data-status={d.status}><Icon className="nav-icon" aria-hidden="true" />{d.status === 'due' ? t('teeth.prod.headDue') : t('teeth.prod.newHead', { date })}</span>;
}

/** In a product's view: the past "New one today" dates and the average time between them. Nothing when there is no replacement yet. */
function ReplaceHistory({ events, product }: { events: Teeth['replacements']; product: TeethProduct }) {
  const { t, i18n } = useTranslation();
  const dates = replacementDates(events, product.id);
  if (!dates.length) return null;
  const avg = avgIntervalDays(dates);
  return (
    <div className="teeth-hist" data-testid="teeth-hist">
      <span className="field__label">{t('teeth.prod.history')}</span>
      <ul className="teeth-hist__list">{dates.slice(0, 6).map((d, i) => <li key={`${d}${i}`}>{dayText(d, i18n.language)}</li>)}</ul>
      {avg !== null && <p className="ui-muted teeth-hist__avg" data-testid="teeth-hist-avg">{t('teeth.prod.every', { n: monthsOf(avg).toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB') })}</p>}
    </div>
  );
}

/** Products: what is missing (shared set-up card), the shelf and the shopping list (shared add flow, same rows as Skin and Hair care). */
export function TeethProducts({ teeth }: { teeth: Teeth }) {
  const { t, i18n } = useTranslation();
  const [sheet, setSheet] = useState<{ product: TeethProduct | null } | null>(null);
  const rows: ShelfRow[] = teeth.products.map((p) => ({ id: p.id, name: fullName(p.name, p.info?.brand), type: p.type, editLabel: t('teeth.prod.edit', { name: p.name }), buy: p.type === 'brush' && brushDue(dayOf(p), teeth.today).status === 'due',
    sub: <><span data-testid="teeth-age">{`${[t(`teeth.type.${p.type}`), p.info?.size && p.type === 'interdental' ? `${sizeLabel(p.info.size, i18n.language)} mm` : ''].filter(Boolean).join(' ')}: ${t('teeth.prod.age', { count: ageDays(dayOf(p), teeth.today) ?? 0 })}`}</span><HeadBadge p={p} today={teeth.today} /></> }));
  const panel = teeth.products.map((p) => ({ id: p.id, name: p.name, type: p.type, info: p.info, sub: t(`teeth.type.${p.type}`) }));
  const parts = useProductsPanel({
    kind: 'teeth', prefix: 'teeth', products: panel,
    remove: (id) => { const p = teeth.products.find((x) => x.id === id); if (p) void removeProduct(p); },
    edit: (id) => setSheet({ product: teeth.products.find((p) => p.id === id) ?? null }),
    shelfExtra: (id, close) => { const p = teeth.products.find((x) => x.id === id); return p ? { details: <ReplaceHistory events={teeth.replacements} product={p} />, actions: <Button onClick={() => { close(); void newOneToday(p); }} data-testid="teeth-new-today"><RefreshCw className="nav-icon" aria-hidden="true" />{t('teeth.prod.newToday')}</Button> } : {}; },
    after: !teeth.loading ? <SuggestCard products={teeth.products} /> : null,
    shelf: (h) => (
      <Shelf prefix="teeth" title={t('teeth.prod.title')} rows={rows} loading={teeth.loading} emptyText={t('teeth.prod.empty')} addLabel={t('teeth.prod.add')} buyLabel={t('teeth.prod.buy')}
        onAdd={h.add} onEdit={h.open} onRemove={h.remove} onBuy={(id) => { const p = teeth.products.find((x) => x.id === id); if (p) void buyAgainOf('teeth', p.name, p.type, p.info); }} />
    ),
  });
  return (
    <>
      <SortableStack pageId="teeth.products" className="rt-cols" testId="teeth-products" items={[
        { id: 'shelf', node: parts.shelf },
        { id: 'buy', node: parts.buy },
        ...(teeth.loading ? [] : [{ id: 'suggest', node: parts.after }]),
      ]} />
      {parts.sheets}
      <Sheet open={!!sheet} onClose={() => setSheet(null)} labelledBy="teeth-sheet-title">{sheet?.product && <Form key={sheet.product.id} product={sheet.product} today={teeth.today} onClose={() => setSheet(null)} />}</Sheet>
    </>
  );
}

function Form({ product, today, onClose }: { product: TeethProduct; today: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [brand, setBrand] = useState(product.info?.brand ?? '');
  const [size, setSize] = useState(product.info?.size ?? '');
  const [brands, setBrands] = useState<string[]>([]);
  useEffect(() => { let on = true; void loadCatalog('teeth').then((c) => { if (on) setBrands(c.brands.map((b) => b.name)); }).catch(() => undefined); return () => { on = false; }; }, []);
  const [name, setName] = useState(product.name);
  const [type, setType] = useState<TeethProductType>(product.type);
  const [start, setStart] = useState<StartWhen | undefined>(startWhenOf(product.openedOn, product.startWhen));
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!name.trim()) return; if (await saveProduct(product, { name: name.trim(), type, openedOn: splitStart(start).date, startWhen: splitStart(start).startWhen, info: { ...product.info, brand: brand.trim() || undefined, size: type === 'interdental' ? size.trim() || undefined : undefined } })) onClose(); };
  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="teeth-sheet-title" className="ui-card__title">{t('teeth.prod.sheetEdit')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor="teeth-name" className="field__label">{t('teeth.prod.name')}</label>
        <input id="teeth-name" className="ui-input field__input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('teeth.prod.namePh')} data-testid="teeth-name" />
      </div>
      <div className="field">
        <label htmlFor="teeth-brand" className="field__label">{t('teeth.prod.brand')}</label>
        <input id="teeth-brand" className="ui-input field__input" list="teeth-brand-list" value={brand} onChange={(e) => setBrand(e.target.value)} autoComplete="off" data-testid="teeth-brand" />
        <datalist id="teeth-brand-list">{brands.map((b) => <option key={b} value={b} />)}</datalist>
      </div>
      <div className="field">
        <span className="field__label">{t('teeth.prod.type')}</span>
        <div className="ui-chips" role="group" aria-label={t('teeth.prod.type')}>
          {TEETH_TYPES.map((x) => <Chip key={x} active={type === x} onClick={() => setType(x)} data-testid={`teeth-type-${x}`}>{t(`teeth.type.${x}`)}</Chip>)}
        </div>
      </div>
      {type === 'interdental' && (
        <div className="field">
          <span className="field__label">{t('teeth.prod.size')}</span>
          <div className="ui-chips" role="group" aria-label={t('teeth.prod.size')}>
            {INTERDENTAL_SIZES.map((z) => <Chip key={z} active={size === z} onClick={() => setSize(size === z ? '' : z)} data-testid={`teeth-size-${z}`}>{sizeLabel(z, i18n.language)}</Chip>)}
          </div>
        </div>
      )}
      <StartedField value={start} onChange={setStart} today={today} testId="teeth-since" />
      <div className="sheet__actions">
        <RemoveButton onClick={() => { onClose(); void removeProduct(product); }} data-testid="teeth-remove" />
        <Button type="submit" variant="primary" className="sheet__save" disabled={!name.trim()} data-testid="teeth-save">{t('teeth.prod.save')}</Button>
      </div>
    </form>
  );
}
