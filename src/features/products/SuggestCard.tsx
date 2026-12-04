import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card, CloseButton, Disclosure } from '../../components/ui';
import type { CatalogKind, CatalogProduct } from '../../lib/products/types.ts';
import { spfLabel } from '../../lib/skin/spf.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { addToBuy, addToShelf } from './actions.ts';
import { draftFromCatalog, fullName } from './draft.ts';
import './recStrings.ts';

const AddProductSheet = lazy(() => import('./AddProductSheet.tsx'));

export interface SuggestItem {
  id: string;
  /** the product type of the gap (the add flow starts with it) */
  type: string;
  /** the type sentence ("Add an SPF 50 sunscreen: you have none for mornings.") */
  line: string;
  /** the Why? text and the pages it comes from */
  because: string;
  sources: { label: string; url: string }[];
  products: CatalogProduct[];
}

const WIDE = '(min-width: 768px)';
const useWide = (): boolean => {
  const [w, setW] = useState(() => (typeof matchMedia === 'function' ? matchMedia(WIDE).matches : false));
  useEffect(() => { if (typeof matchMedia !== 'function') return; const m = matchMedia(WIDE); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return w;
};
const withoutSpf = (name: string): string => name.replace(/[\s\-–,]*\bSPF\s*\d{1,3}\+?/i, '').replace(/\s{2,}/g, ' ').replace(/[\s\-–,]+$/, '').trim() || name;

/**
 * The Suggestions card of a Products tab (Skin, Hair, Teeth): each suggestion is its own block, a bold type sentence, 2 matching products (3 on desktop; brand on its own line, name
 * clamped to two lines), then one footer line: Why? (folded) on the left and Not for me on the right. A product's circled + asks where it goes: my shelf or the shopping list.
 * One quiet line when nothing is missing.
 */
export function SuggestCard({ kind, prefix, items, onHide }: { kind: CatalogKind; prefix: string; items: SuggestItem[]; onHide: (id: string) => void }) {
  const { t } = useTranslation();
  const wide = useWide();
  const [why, setWhy] = useState<string | null>(null);
  const [pick, setPick] = useState<CatalogProduct | null>(null);
  const [own, setOwn] = useState<string | null>(null);
  const d = pick ? draftFromCatalog(pick) : null;
  return (
    <Card className="rt-shelf ui-stack" data-testid={`${prefix}-suggest`}>
      <div className="ui-card__title">{t('prod.rec.title')}</div>
      {items.length === 0 && <p className="ui-muted" data-testid={`${prefix}-suggest-none`}>{t('prod.rec.none')}</p>}
      {items.map((s, i) => (
        <section key={s.id} className="sug" data-testid={`${prefix}-suggest-item`} data-gap={s.id}>
          <p className="sug__line">{s.line}</p>
          <ul className="rt-shelf__list">
              {s.products.slice(0, wide ? 3 : 2).map((x, j) => {
                const info = draftFromCatalog(x).info;
                const rid = `${prefix}-sug-${i}-${j}`; // the button is named by "Add" plus the product's own name
                const spf = info.spf ? spfLabel(info.spf, !!info.spfPlus) : null;
                return (
                  <li key={`${x.brand}-${x.name}`} className="rt-shelf__row">
                    <span className="rt-shelf__text">
                      {x.brandName && <span className="rt-shelf__sub">{x.brandName}</span>}
                      <span className="rt-shelf__name sug__name" id={rid}>{spf ? withoutSpf(x.name) : x.name}</span>
                      {spf && <span className="rt-shelf__sub">{spf}</span>}
                    </span>
                    <button type="button" className="icon-btn" onClick={() => setPick(x)} id={`${rid}-add`} aria-label={t('prod.rec.addShort')} aria-labelledby={`${rid}-add ${rid}`} data-testid={`${prefix}-suggest-add`}><Plus className="nav-icon" aria-hidden="true" /></button>
                  </li>
                );
              })}
            <li className="rt-shelf__row"><button type="button" className="ui-link" onClick={() => setOwn(s.type)} data-testid={`${prefix}-suggest-own`}><Plus className="nav-icon" aria-hidden="true" />{t('prod.rec.own')}</button></li>
          </ul>
          <div className="sug__foot">
            <Disclosure open={why === s.id} onToggle={() => setWhy(why === s.id ? null : s.id)} testId={`${prefix}-suggest-why`}>{t('prod.rec.why')}</Disclosure>
            <button type="button" className="ui-link" onClick={() => onHide(s.id)} data-testid={`${prefix}-suggest-hide`}>{t('prod.rec.notForMe')}</button>
          </div>
          {why === s.id && <p className="ui-muted prod-note">{s.because} {s.sources.map((r, i) => <span key={r.url}>{i > 0 && ' · '}<a href={r.url} target="_blank" rel="noopener noreferrer">{r.label}</a></span>)}</p>}
        </section>
      ))}
      {own !== null && <Suspense fallback={null}><AddProductSheet kind={kind} type={own} own open onClose={() => setOwn(null)} onAddShelf={(d) => addToShelf(kind, d)} /></Suspense>}
      <Sheet open={!!pick} onClose={() => setPick(null)} labelledBy="sug-pick-title">
        {pick && d && (
          <div className="sheet__body" data-testid={`${prefix}-suggest-choice`}>
            <div className="sheet__head"><h2 id="sug-pick-title" className="ui-card__title">{fullName(pick.name, pick.brandName)}</h2><CloseButton onClick={() => setPick(null)} /></div>
            <Button variant="primary" block onClick={() => { void addToShelf(kind, d); setPick(null); }} data-testid={`${prefix}-suggest-shelf`}>{t('prod.rec.toShelf')}</Button>
            <Button block onClick={() => { void addToBuy(kind, d); setPick(null); }} data-testid={`${prefix}-suggest-buy`}>{t('prod.rec.toBuy')}</Button>
          </div>
        )}
      </Sheet>
    </Card>
  );
}
