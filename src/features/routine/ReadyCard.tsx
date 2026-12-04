import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card, Chip } from '../../components/ui';
import { SparesRow, type SpareItem } from './SparesRow.tsx';
import './strings.ts';

export interface ReadyRow { id: string; label: string; sub?: string; /** a basic she has no product for: "Missing" and an Add */ onAdd?: () => void }
export interface ReadyGroup { id: string; label?: string; rows: ReadyRow[]; spares?: SpareItem[] }

/**
 * The set-up card of Skin care and Hair care: "Your routine" (says "Add what you have" while the shelf is empty, "Built from N products" after), Morning and
 * Evening together, or the Wash day). Missing basics are rows with Add, spares swap in with one tap, one optional question. There is no confirm button: as soon as the shelf has a product the normal routine card takes over by itself.
 */
export function ReadyCard({ prefix, built, groups, question, onAdd }: { prefix: string; built: number; groups: readonly ReadyGroup[]; question?: ReactNode; /** absent = no Add button in the heading (the section has its own) */ onAdd?: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="rt-today rt-o1 ui-stack" data-testid={`${prefix}-ready`} data-card={`${prefix}-ready`}>
      <div className="rt-head">
        <div className="rt-head__text">
          <h2 className="rt-head__title">{t('routine.ready.yours')}</h2>
          <span className="rt-head__sub">{built ? t('routine.ready.built', { count: built }) : t('routine.ready.none')}</span>
        </div>
        {onAdd && <div className="rt-head__actions">
          <Button size="sm" onClick={onAdd} data-testid={`${prefix}-ready-add`}><Plus className="nav-icon" aria-hidden="true" />{t('routine.pick.add')}</Button>
        </div>}
      </div>
      {groups.map((g) => (
        <div key={g.id} className="rt-ready__group" data-testid={`${prefix}-ready-${g.id}`}>
          {g.label && <span className="rt-also__label">{g.label}</span>}
          <ul className="rt-steps">
            {g.rows.map((r) => (
              <li key={r.id} className="rt-ready__row">
                <span className="rt-ready__text"><b className="rt-ready__name">{r.label}</b>{(r.onAdd ? t('routine.ready.missing') : r.sub) && <span className="rt-ready__sub">{r.onAdd ? t('routine.ready.missing') : r.sub}</span>}</span>
                {r.onAdd && <button type="button" className="ui-link rt-link rt-step__pick" onClick={r.onAdd} data-testid={`${prefix}-ready-missing`}><Plus className="nav-icon" aria-hidden="true" />{t('routine.ready.add')}</button>}
              </li>
            ))}
          </ul>
          {g.spares && <SparesRow prefix={prefix} items={g.spares} />}
        </div>
      ))}
      {question}
    </Card>
  );
}

/** The one optional question of the set-up card (skin type, hair type): one tap, tap again to clear, skipping keeps the defaults. */
export function ReadyQuestion<T extends string>({ prefix, label, value, options, onPick }: { prefix: string; label: string; value: T | undefined; options: readonly { value: T; label: string }[]; onPick: (v: T | undefined) => void }) {
  return (
    <div className="rt-ready__ask" role="group" aria-label={label} data-testid={`${prefix}-ready-ask`}>
      <span className="rt-also__label">{label}</span>
      <div className="rt-also__chips">
        {options.map((o) => <Chip key={o.value} active={value === o.value} onClick={() => onPick(value === o.value ? undefined : o.value)} data-testid={`${prefix}-ready-ask-chip`} data-id={o.value}>{o.label}</Chip>)}
      </div>
    </div>
  );
}
