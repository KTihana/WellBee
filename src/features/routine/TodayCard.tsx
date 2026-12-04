import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Fragment, useState } from 'react';
import { ChevronRight, Info, Plus } from 'lucide-react';
import { Card, Chip, Disclosure, SwipeRow, TickMark } from '../../components/ui';
import './strings.ts';

export interface TodayStep { id: string; label: string; /** a subheading above this row (Hair care wash day: "In the shower \u00b7 wet hair") */ group?: string; sub?: string; /** one short how-to line under the name (Hair care: "Wet hair \u00b7 scalp \u00b7 1\u20132 min, then rinse"); always one line */ how?: string; tag?: ReactNode; /** a step with a product: the › at the right end opens it (product, days, remove) and the row can be held and dragged */ onOpen?: () => void; /** swipe left (or the step sheet's trash) removes the step; an Undo toast follows */ onRemove?: () => void; /** a plain step with no product yet: tap "Choose product" */ onPick?: () => void; /** a quiet clash line under the row, with Why? (the key of its explanation) */ clash?: { text: string; why: string }; /** a small row under the step that always keeps its space (Teeth: "Bleeding?") */ below?: ReactNode }

export function StepClash({ text, why }: { text: string; why: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="skin-clash__item" data-testid="skin-clash-line">
      <span className="skin-clash__row"><Info className="nav-icon" aria-hidden="true" /><span>{text}</span></span>
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="skin-clash-why">{t('skin.clash.why')}</Disclosure>
      {open && <p className="ui-muted skin-clash__why" data-testid="skin-clash-why-text">{t(why)}</p>}
    </div>
  );
}

export interface StepDrag { list: string; rowProps: (list: string, i: number) => object; endProps: (list: string) => object }

/** The steps as rows with a round tick (tap = tick in place), a › that opens the step, hold and drag to reorder, and "+ Add step" as the last row. Used by the today card and by the day sheet. */
export function StepList({ prefix, steps, ticked, skipped, onToggle, drag, onAddStep, readOnly }: { prefix: string; steps: readonly TodayStep[]; ticked: ReadonlySet<string>; /** steps she skipped: unticked, dimmed, with "Skipped"; a tap ticks them */ skipped?: ReadonlySet<string>; onToggle: (id: string) => void; drag?: StepDrag; onAddStep?: () => void; /** a future day in the Calendar: shown, not ticked */ readOnly?: boolean }) {
  const { t } = useTranslation();
  const [rev, setRev] = useState<string | null>(null);
  return (
    <ul className="rt-steps" data-testid={`${prefix}-steps`}>
      {steps.map((s, i) => {
        const row = (
          <div className="rt-steprow__in">
            <button type="button" className="rt-step" role="checkbox" aria-checked={ticked.has(s.id)} aria-readonly={readOnly || undefined} data-skipped={skipped?.has(s.id) || undefined} onClick={readOnly ? undefined : () => onToggle(s.id)} data-nodrag={drag && s.onOpen ? undefined : true} data-testid={`${prefix}-step`} data-id={s.id}>
              <span style={{ display: 'contents' }} data-nodrag><TickMark /></span>
              <span className="rt-step__text"><b className="rt-step__name">{s.label}</b>{skipped?.has(s.id) ? <span className="rt-step__sub rt-step__skipped" data-testid={`${prefix}-step-skipped`}>{t('routine.skipped')}</span> : (s.onPick ? t('routine.ready.missing') : s.sub) && <span className="rt-step__sub">{s.onPick ? t('routine.ready.missing') : s.sub}</span>}{s.tag}{s.how && <span className="rt-step__how" data-testid={`${prefix}-step-how`}>{s.how}</span>}</span>
            </button>
            {s.onPick && <button type="button" className="ui-link rt-link rt-step__pick" onClick={s.onPick} data-nodrag data-testid={`${prefix}-step-pick`}><Plus className="nav-icon" aria-hidden="true" />{t('routine.ready.add')}</button>}
            {s.onOpen && <button type="button" className="rt-step__open" aria-label={t('routine.step.edit', { name: s.label })} onClick={s.onOpen} data-nodrag data-testid={`${prefix}-step-open`}><ChevronRight className="nav-icon" aria-hidden="true" /></button>}
            {s.clash && <StepClash text={s.clash.text} why={s.clash.why} />}
            {s.below}
          </div>
        );
        return (
          <Fragment key={s.id}>
            {s.group && <li className="rt-steps__group" data-testid={`${prefix}-group`}>{s.group}</li>}
            <li className="rt-steprow" {...(drag && s.onOpen ? drag.rowProps(drag.list, i) : {})}>
              {s.onRemove ? <SwipeRow id={s.id} revealed={rev === s.id} setRevealed={setRev} onRemove={s.onRemove} label={s.label}>{row}</SwipeRow> : row}
            </li>
          </Fragment>
        );
      })}
      {onAddStep && (
        <li className="rt-steprow" {...(drag ? drag.endProps(drag.list) : {})}>
          <button type="button" className="rt-step rt-step--add" onClick={onAddStep} data-testid={`${prefix}-step-add`}><Plus className="nav-icon" aria-hidden="true" /><span className="rt-step__text"><b className="rt-step__name">{t('routine.step.add')}</b></span></button>
        </li>
      )}
    </ul>
  );
}

/**
 * The one "today" card of Skin care and Hair care: the steps as rows with a tick circle (tap = tick in place; rows, button and links keep their size),
 * a › on every step (opens it: product, days, remove), hold and drag to reorder, "+ Add step" last, a small "Guide me" link and the Lazy version as a small chip.
 */
export function TodayCard({ prefix, title, sub, steps, ticked, skipped, onToggle, onGuide, onLazy, drag, onAddStep, actions, headerExtra, children }: {
  prefix: string; title: string; sub?: string; steps: readonly TodayStep[]; ticked: ReadonlySet<string>; skipped?: ReadonlySet<string>;
  onToggle: (id: string) => void; drag?: StepDrag; onAddStep?: () => void; /** a quiet action at the right end of the heading row (Hair care: Washed today) */ actions?: ReactNode; /** under the sub line (Hair care: Other day) */ headerExtra?: ReactNode; onGuide?: () => void; onLazy?: () => void; children?: ReactNode;
}) {
  const { t } = useTranslation();
  const all = steps.length > 0 && steps.every((s) => ticked.has(s.id));
  return (
    <Card className="rt-today rt-o1 ui-stack" data-testid={`${prefix}-today`} data-card={`${prefix}-today`} data-all={all || undefined}>
      <div className="rt-head">
        <div className="rt-head__text">
          <h2 className="rt-head__title" data-testid={`${prefix}-today-title`}>{title}</h2>
          {sub && <span className="rt-head__sub">{sub}</span>}
          {headerExtra}
        </div>
        {actions && <div className="rt-head__actions">{actions}</div>}
      </div>
      <StepList prefix={prefix} steps={steps} ticked={ticked} skipped={skipped} onToggle={onToggle} drag={drag} onAddStep={onAddStep} />
      {children}
      {(onGuide || onLazy) && (
        <div className="rt-foot">
          {onGuide ? <button type="button" className="ui-btn rt-link" onClick={onGuide} data-testid={`${prefix}-guide`}>{t('routine.guide')}<ChevronRight className="nav-icon" aria-hidden="true" /></button> : <span />}
          {onLazy && <Chip onClick={onLazy} data-testid={`${prefix}-lazy`}>{t('routine.lazy')}</Chip>}
        </div>
      )}
    </Card>
  );
}
