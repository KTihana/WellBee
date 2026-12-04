import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui';
import './strings.ts';

export interface AlsoItem { id: string; label: string }

/** "Also today": one-tap chips for what she did that was not scheduled (a wash, a mask, an extra routine). Tap = logged for that day, tap again = undone; no sheet, no fields. */
export function AlsoRow({ prefix, items, ticked, onToggle }: { prefix: string; items: readonly AlsoItem[]; ticked: ReadonlySet<string>; onToggle: (id: string) => void }) {
  const { t } = useTranslation();
  if (!items.length) return null;
  return (
    <div className="rt-also" role="group" aria-label={t('routine.also')} data-testid={`${prefix}-also`}>
      <span className="rt-also__label">{t('routine.also')}</span>
      <div className="rt-also__chips">
        {items.map((i) => (
          <Chip key={i.id} active={ticked.has(i.id)} onClick={() => onToggle(i.id)} data-testid={`${prefix}-also-chip`} data-id={i.id}>{i.label}</Chip>
        ))}
      </div>
    </div>
  );
}
