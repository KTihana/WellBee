import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui';
import './strings.ts';

export interface SpareItem { id: string; label: string; onSwap: () => void }

/** "Also on your shelf": products of a type the routine already uses but not in it; one tap swaps one in. */
export function SparesRow({ prefix, items }: { prefix: string; items: readonly SpareItem[] }) {
  const { t } = useTranslation();
  if (!items.length) return null;
  return (
    <div className="rt-also" role="group" aria-label={t('routine.ready.spares')} data-testid={`${prefix}-spares`}>
      <span className="rt-also__label">{t('routine.ready.spares')}</span>
      <div className="rt-also__chips">
        {items.map((i) => <Chip key={i.id} onClick={i.onSwap} aria-label={t('routine.ready.swap', { name: i.label })} data-testid={`${prefix}-spare`}>{i.label}</Chip>)}
      </div>
    </div>
  );
}
