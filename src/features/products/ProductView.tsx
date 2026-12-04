import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import type { ProductInfo } from '../../lib/db/entities.ts';
import type { CatalogKind } from '../../lib/products/types.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { fridgeSource } from '../../lib/products/storage.ts';
import { fullName } from './draft.ts';
import { IngredientList } from './IngredientList.tsx';
import { usageInstructionsFor } from './usageGuide.ts';
import { usePhoto } from './usePhoto.ts';
import './strings.ts';

interface Props {
  kind: CatalogKind; open: boolean; onClose: () => void;
  name: string; type?: string; info?: ProductInfo; /** the small line under the name (type) */ sub?: string;
  /** a list read from a photo for a product that had none */
  onIngredients: (ingredients: string[]) => void;
  /** note, link and the shelf's own facts (opened on, patch test) */
  details?: ReactNode;
  /** conflicts with the routine, shown with the ingredients */
  warnings?: ReactNode;
  /** Edit / Got it / Remove */
  actions?: ReactNode;
}

/** The product view of both sections: name, ingredients with highlights and the explanation popover. */
export default function ProductView(p: Props) {
  return <Sheet open={p.open} onClose={p.onClose} labelledBy="prod-view-title"><View {...p} /></Sheet>;
}

function View({ kind, onClose, name, type, info, sub, onIngredients, details, warnings, actions }: Props) {
  const { t, i18n } = useTranslation();
  const ings = info?.ingredients ?? [];
  const howToUse = usageInstructionsFor(kind, type ?? info?.type, info?.directions, i18n.language);
  const fridge = fridgeSource(name, info?.brand);
  const photo = usePhoto(kind, onIngredients);
  const secure = typeof window === 'undefined' || window.isSecureContext !== false;
  const url = info?.ingredientsUrl;
  const source = url === undefined ? null : url === '' ? t('prod.ingPhoto') : /openbeautyfacts/.test(url) ? t('prod.ingFrom', { source: t('prod.ingObf') }) : t('prod.ingFrom', { source: new URL(url).hostname.replace(/^www\./, '') });
  return (
    <div className="sheet__body" data-testid="prod-view">
      <div className="sheet__head">
        <div className="prod-view__title">
          <h2 id="prod-view-title" className="ui-card__title">{fullName(name, info?.brand)}</h2>
          {sub && <span className="ui-muted">{sub}</span>}
        </div>
        <CloseButton onClick={onClose} />
      </div>
      {details}
      {fridge && info?.storage !== 'shelf' && (
        <p className="ui-muted prod-note" data-testid="prod-fridge">{t('prod.box.fridgeLine')} <a href={fridge.url} target="_blank" rel="noopener noreferrer">{t('prod.box.source', { source: fridge.label })}</a></p>
      )}
      {warnings}
      <div className="field" data-testid="prod-how-to-use">
        <span className="field__label">{t('prod.howToUse')}</span>
        <p className="prod-note">{howToUse}</p>
      </div>
      {kind !== 'teeth' && (
      <div className="field">
        <span className="field__label">{ings.length ? t('prod.ingredientsN', { count: ings.length }) : t('prod.ingredients')}</span>
        {ings.length > 0 ? (
          <>
            <IngredientList ingredients={ings} kind={kind} />
            {source && <p className="ui-muted prod-note" data-testid="prod-source">{url && /^https?:/.test(url) ? <a href={url} target="_blank" rel="noopener noreferrer">{source}</a> : source}. {t('prod.ingMore')}</p>}
          </>
        ) : (
          <>
            <p className="ui-muted prod-note">{t('prod.noList')}</p>
            <Button onClick={photo.open} disabled={!secure || photo.state === 'reading'} data-testid="prod-add-ing"><Camera className="nav-icon" aria-hidden="true" />{t('prod.addIng')}</Button>
            <input ref={photo.input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void photo.pick(f); }} />
            {!secure && <p className="ui-muted prod-note">{t('prod.cameraNeedsHttps')}</p>}
            {photo.state !== 'idle' && <p className={photo.state === 'reading' ? 'ui-muted prod-note' : 'scan__bad'} role="status">{photo.state === 'reading' ? t('prod.reading') : photo.state === 'fail-load' ? t('prod.loadFail') : photo.state === 'empty' ? t('prod.empty') : t('prod.readFail')}</p>}
          </>
        )}
      </div>
      )}
      {actions && <div className="sheet__actions">{actions}</div>}
    </div>
  );
}
