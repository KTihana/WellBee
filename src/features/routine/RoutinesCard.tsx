import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus } from 'lucide-react';
import { Button, Card, SwipeRow, TickMark } from '../../components/ui';
import './strings.ts';

export interface RoutineRow { id: string; name: string; /** days and step count, e.g. "Mon, Thu · 4 steps" */ sub: string; /** a tick = done today (omitted when it does not apply today) */ done?: boolean; onTick?: () => void; onRemove?: () => void }

/** Plan tab, "Your routines": every routine as a compact row (name, days, steps). Tap = open it in the editor; the round tick on the right = done today (tap again = undo). Extra routines swipe to Remove. */
export function RoutinesCard({ prefix, rows, onOpen, onEdit, onAdd }: { prefix: string; rows: readonly RoutineRow[]; onOpen: (id: string) => void; onEdit: () => void; onAdd: () => void }) {
  const { t } = useTranslation();
  const [rev, setRev] = useState<string | null>(null);
  return (
    <Card className="rt-routines ui-stack" data-testid={`${prefix}-routines`} data-card={`${prefix}-routines`}>
      <div className="rt-head">
        <div className="ui-card__title">{t('routine.routines')}</div>
        <Button size="sm" onClick={onEdit} data-testid={`${prefix}-plan-edit`}><Pencil className="nav-icon" aria-hidden="true" />{t('routine.edit')}</Button>
      </div>
      <ul className="rt-rlist">
        {rows.map((r) => {
          const inner = (
            <div className="rt-rrow">
              <button type="button" className="rt-rrow__main" onClick={() => onOpen(r.id)} data-testid={`${prefix}-routine`} data-id={r.id}>
                <span className="rt-rrow__name">{r.name}</span><span className="rt-rrow__sub">{r.sub}</span>
              </button>
              <button type="button" className="rt-rrow__tick" role="checkbox" aria-checked={!!r.done} aria-label={`${r.name}: ${t('routine.done')}`} disabled={!r.onTick} onClick={r.onTick} data-testid={`${prefix}-routine-tick`}><TickMark /></button>
            </div>
          );
          return <li key={r.id}>{r.onRemove ? <SwipeRow id={r.id} revealed={rev === r.id} setRevealed={setRev} onRemove={r.onRemove} label={r.name}>{inner}</SwipeRow> : inner}</li>;
        })}
      </ul>
      <Button block onClick={onAdd} data-testid={`${prefix}-plan-add`}><Plus className="nav-icon" aria-hidden="true" />{t('routine.plan.add')}</Button>
    </Card>
  );
}
