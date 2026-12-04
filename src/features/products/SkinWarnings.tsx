import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import type { ProductInfo, SkinProduct } from '../../lib/db/entities.ts';
import { checkIngredients } from '../../lib/skin/ingredients.ts';
import './strings.ts';
import '../skincare/strings.ts';

/** Conflicts of one product with the rest of the skin shelf (retinoid with an acid or vitamin C) and, when pregnancy mode is on, ingredients to ask a doctor about. Quiet lines, nothing when clear. */
export function SkinWarnings({ info, shelf, pregnancy }: { info: ProductInfo | undefined; shelf: readonly Pick<SkinProduct, 'type'>[]; pregnancy: 'off' | 'trying' | 'pregnant' }) {
  const { t } = useTranslation();
  if (!info?.ingredients?.length) return null;
  const found = checkIngredients(info.ingredients.join(', '), { pregnancy, shelf }).filter((f) => f.flag === 'clash' || f.flag === 'pregnancy');
  const lines = [...new Set(found.map((f) => (f.flag === 'clash' ? t('prod.clashWith', { with: t(`skin.type.${f.with}`).toLowerCase() }) : t('prod.notFor'))))];
  if (!lines.length) return null;
  return (
    <ul className="skin-clash" data-testid="prod-warnings">
      {lines.map((l) => <li key={l} className="skin-clash__item"><span className="skin-clash__row"><TriangleAlert className="nav-icon" aria-hidden="true" /><span>{l}</span></span></li>)}
    </ul>
  );
}
