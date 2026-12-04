import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import type { CatalogKind } from '../../lib/products/types.ts';
import { addToShelf } from '../products/actions.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import './strings.ts';

const AddProductSheet = lazy(() => import('../products/AddProductSheet.tsx'));

/**
 * "Choose product" for a routine step: the shelf products of that step's type, one tap picks; "Add product" opens the shared add flow for that type
 * (a product added there is picked right away).
 */
export function StepProductPicker({ kind, type, title, options, open, onClose, onPick }: {
  kind: CatalogKind; type: string; title: string; options: { id: string; name: string }[]; open: boolean; onClose: () => void; onPick: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  return (
    <>
      {/* closing this sheet to show the add flow fires the dialog's close event: that must not tear the whole picker (and the add flow with it) down */}
      <Sheet open={open && !adding} onClose={() => { if (!adding) onClose(); }} labelledBy="step-pick-title">
        <div className="sheet__body" data-testid="step-picker">
          <div className="sheet__head"><h2 id="step-pick-title" className="ui-card__title">{title}</h2><CloseButton onClick={onClose} /></div>
          {options.length > 0 && (
            <ul className="rt-shelf__list">
              {options.map((o) => <li key={o.id} className="rt-shelf__row"><button type="button" className="rt-shelf__main" onClick={() => { onPick(o.id); onClose(); }} data-testid="step-pick-option"><span className="rt-shelf__text"><span className="rt-shelf__name">{o.name}</span></span></button></li>)}
            </ul>
          )}
          <Button variant="primary" block onClick={() => setAdding(true)} data-testid="step-pick-add"><Plus className="nav-icon" aria-hidden="true" />{t('routine.pick.add')}</Button>
        </div>
      </Sheet>
      {adding && <Suspense fallback={null}><AddProductSheet kind={kind} type={type} open onClose={() => setAdding(false)} onAddShelf={(d) => addToShelf(kind, d)} onAdded={(p) => { setAdding(false); onPick(p.id); onClose(); }} /></Suspense>}
    </>
  );
}
