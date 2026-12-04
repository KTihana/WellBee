import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Plus, type LucideIcon } from 'lucide-react';
import { Button, Card, Disclosure, SwipeRow, TickMark } from '../../components/ui';
import { StepClash } from './TodayCard.tsx';
import { type DragState } from './useRowDrag.ts';
import type { RoutineRow } from './RoutinesCard.tsx';
import './strings.ts';

export interface PlanStep { id: string; name: string; sub?: string; /** swipe left removes the step (Undo toast follows) */ onRemove?: () => void; clash?: { text: string; why: string }; /** a basic with no product ("Missing"): the row opens its sheet (pick or add a product, or remove the basic) */ onAdd?: () => void; onOpen?: () => void }
/** A card that shows ONE night of a rotation (Evening): a row of day chips (weekday over what that night is); the chosen day's steps are listed. Empty rows are reserved so the card never changes height. */
export interface PlanWeek { /** one line naming the chosen day's night (kept in place so nothing moves) */ caption?: string; chips: { id: string; top: string; bottom: ReactNode; on: boolean; today?: boolean; label: string; onPick: () => void }[]; ghosts: number; /** a quiet line in the reserved blank band on a rest night */ restLine?: string }
export interface PlanGroup {
  id: string; label: string; icon: LucideIcon; stepCount: number;
  steps: PlanStep[]; onAddStep: () => void; week?: PlanWeek;
}
export interface RowDrag { drag: DragState | null; rowProps: (list: string, i: number) => object; endProps: (list: string) => object }

/** Plan tab: the routine blocks sit side by side (equal width) on wide screens and stacked on the phone; each is its own card. */
export function RoutinePair({ children }: { children: ReactNode }) { return <div className="rt-pair" data-testid="rt-pair">{children}</div>; }

/**
 * One routine as its own card on the Plan tab (Morning or Evening, Wash day or Light day): a heading row (icon, name, step count),
 * then its steps, numbered. A step row has a › that opens it, swipes left to remove, and can be held and dragged (inside its card, and into the other one);
 * "+ Add step" is the last row. The drop row under the pointer is outlined in black.
 */
export function RoutineCard({ prefix, group: g, dnd }: { prefix: string; group: PlanGroup; dnd: RowDrag }) {
  const { t } = useTranslation();
  const [rev, setRev] = useState<string | null>(null);
  const Icon = g.icon;
  return (
    <Card className="rt-routine ui-stack" data-testid={`${prefix}-routine`} data-card={`${prefix}-routine-${g.id}`} data-id={g.id}>
      <div className="rt-head">
        <div className="rt-routine__title"><Icon className="nav-icon" aria-hidden="true" /><h2 className="ui-card__title">{g.label}</h2></div>
        <div className="rt-head__actions">
          <span className="rt-head__sub" data-testid={`${prefix}-routine-count`}>{t('routine.steps', { count: g.stepCount })}</span>
        </div>
      </div>
      {g.week && (
        <div className="rt-weekrow" role="group" aria-label={g.label} data-testid={`${prefix}-weekrow`}>
          {g.week.chips.map((c) => (
            <button key={c.id} type="button" className="rt-weekchip" aria-pressed={c.on} aria-label={c.label} data-today={c.today || undefined} onClick={c.onPick} data-testid={`${prefix}-weekchip`} data-id={c.id}>
              <span className="rt-weekchip__top">{c.top}</span><span className="rt-weekchip__bottom">{c.bottom}</span>
            </button>
          ))}
        </div>
      )}
      {g.week?.caption !== undefined && <p className="rt-weekcap ui-muted" data-testid={`${prefix}-weekcap`}>{g.week.caption || '\u00a0'}</p>}
      <ol className="rt-steps rt-steps--n" data-testid={`${prefix}-plan-steps`} data-list={g.id}>
        {g.steps.map((s, i) => {
          const row = (
            <div className="rt-steprow__in">
              <button type="button" className="rt-step rt-step--plain" onClick={s.onOpen ?? s.onAdd} disabled={!s.onOpen && !s.onAdd} data-testid={`${prefix}-plan-step`} data-id={s.id}>
                <span className="rt-step__no" aria-hidden="true">{i + 1}</span>
                <span className="rt-step__text"><b className="rt-step__name">{s.name}</b>{(s.onAdd ? t('routine.ready.missing') : s.sub) && <span className="rt-step__sub">{s.onAdd ? t('routine.ready.missing') : s.sub}</span>}</span>
                {s.onOpen ? <ChevronRight className="nav-icon rt-step__go" aria-hidden="true" /> : <Plus className="nav-icon rt-step__go" aria-hidden="true" />}
              </button>
              {s.clash && <StepClash text={s.clash.text} why={s.clash.why} />}
            </div>
          );
          return (
            <li key={s.id} className="rt-steprow" {...(s.onOpen && !s.onAdd ? dnd.rowProps(g.id, i) : {})}>
              {s.onRemove ? <SwipeRow id={`${g.id}:${s.id}`} revealed={rev === `${g.id}:${s.id}`} setRevealed={setRev} onRemove={s.onRemove} label={s.name} busy={!!dnd.drag}>{row}</SwipeRow> : row}
            </li>
          );
        })}
        {g.week && Array.from({ length: Math.max(0, g.week.ghosts - g.steps.length) }, (_, i) => <li key={`ghost${i}`} className="rt-steprow rt-steprow--ghost" aria-hidden={i === 0 && g.week?.restLine ? undefined : true}><span className="rt-step rt-step--plain">{i === 0 && g.week?.restLine ? <span className="ui-muted" data-testid={`${prefix}-restline`}>{g.week.restLine}</span> : '\u00a0'}</span></li>)}
        <li className="rt-steprow" {...dnd.endProps(g.id)}>
          <button type="button" className="rt-step rt-step--add" onClick={g.onAddStep} data-testid={`${prefix}-step-add`}><Plus className="nav-icon" aria-hidden="true" /><span className="rt-step__text"><b className="rt-step__name">{t('routine.step.add')}</b></span></button>
        </li>
      </ol>
    </Card>
  );
}

/** Plan tab, "Extra routines" (a weekly mask, body care): swipe to remove, tap to open, Add routine, and "More" with what used to live in the editor. */
export function ExtrasCard({ prefix, extras, onOpenExtra, onAddRoutine, more }: { prefix: string; extras: readonly RoutineRow[]; onOpenExtra: (id: string) => void; onAddRoutine: () => void; more?: ReactNode }) {
  const { t } = useTranslation();
  const [rev, setRev] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  return (
    <Card className="rt-routines ui-stack" data-testid={`${prefix}-routines`} data-card={`${prefix}-routines`}>
      <div className="ui-card__title">{t('routine.editor.extra')}</div>
      {extras.length > 0 && (
        <ul className="rt-rlist">
          {extras.map((r) => {
            const inner = (
              <div className="rt-rrow">
                <button type="button" className="rt-rrow__main" onClick={() => onOpenExtra(r.id)} data-testid={`${prefix}-extra-row`} data-id={r.id}>
                  <span className="rt-rrow__name">{r.name}</span><span className="rt-rrow__sub">{r.sub}</span>
                </button>
                <button type="button" className="rt-rrow__tick" role="checkbox" aria-checked={!!r.done} aria-label={`${r.name}: ${t('routine.done')}`} disabled={!r.onTick} onClick={r.onTick} data-testid={`${prefix}-routine-tick`}><TickMark /></button>
              </div>
            );
            return <li key={r.id}>{r.onRemove ? <SwipeRow id={r.id} revealed={rev === r.id} setRevealed={setRev} onRemove={r.onRemove} label={r.name}>{inner}</SwipeRow> : inner}</li>;
          })}
        </ul>
      )}
      <Button block onClick={onAddRoutine} data-testid={`${prefix}-plan-add`}><Plus className="nav-icon" aria-hidden="true" />{t('routine.plan.add')}</Button>
      {more && <>
        <Disclosure open={showMore} onToggle={() => setShowMore(!showMore)} testId={`${prefix}-routines-more`}>{showMore ? t('routine.editor.less') : t('routine.editor.more')}</Disclosure>
        {showMore && <div className="sheet__extra" data-testid={`${prefix}-routines-more-body`}>{more}</div>}
      </>}
    </Card>
  );
}
