import { useTranslation } from 'react-i18next';
import { Segmented } from '../../components/ui';
import type { Box } from '../../lib/products/storage.ts';
import './strings.ts';

/** "Keep it in: Shelf | Fridge", the one control for where a product lives (Skin care and Hair care). */
export function StorageField({ value, onChange }: { value: Box; onChange: (b: Box) => void }) {
  const { t } = useTranslation();
  return (
    <div className="field">
      <span className="field__label" id="prod-box-l">{t('prod.box.where')}</span>
      <Segmented labelledBy="prod-box-l" value={value} onChange={onChange} options={(['shelf', 'fridge'] as const).map((b) => ({ value: b, label: t(`prod.box.${b}`), testId: `prod-box-${b}` }))} />
    </div>
  );
}
