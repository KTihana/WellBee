import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleMinus, Pencil, Plus } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, RemoveButton, Segmented } from '../../components/ui';
import { toggleWeekday } from '../../lib/careDays.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { weekdayNames } from './dates.ts';
import './strings.ts';

export interface StepSheetProps {
  prefix: string; open: boolean; onClose: () => void;
  /** add mode: pick a shelf product to put in the routine; edit mode: swap the product, days, time of day, remove */
  mode: 'edit' | 'add';
  title: string;
  /** edit: the shelf products of this step's type; add: shelf products not in this routine yet */
  options: { id: string; name: string }[];
  currentId?: string;
  onPick: (id: string) => void;
  onAddNew: () => void;
  /** ISO weekdays; absent = every day / automatic. Omitted = the step has no days of its own */
  days?: { value: number[] | undefined; autoText?: string; onChange: (d: number[] | undefined) => void };
  /** Skin care: Morning or Evening */
  when?: { value: 'am' | 'pm'; onChange: (w: 'am' | 'pm') => void };
  /** "Skip today" (a choice, not a miss; the routine still counts as done without it); in a skipped step's sheet it reads "Don't skip". Only where the sheet is for today's step. */
  skip?: { skipped: boolean; onToggle: () => void };
  onRemove?: () => void;
  /** open the shared product edit sheet (brand, name, type, started, SPF ...) for this step's product */
  onEditProduct?: () => void;
  /** a built-in step with no product (scalp massage, protective style): only Remove */
  noProduct?: boolean;
  /** the label above the choices when they are not products (Teeth: the steps to add) and no "Add new" chip */
  choiceLabel?: string;
  /** a block right under the title (Hair care: the step's how-to) */
  extra?: ReactNode;
}

/**
 * ONE small sheet for a routine step (Skin care and Hair care, Today and Plan): the product (shelf products of the type, or Add new), the days it happens on,
 * Morning / Evening (skin), and Remove with an Undo toast. Every change saves at once; there is no Save button.
 */
export function StepSheet(p: StepSheetProps) {
  return <Sheet open={p.open} onClose={p.onClose} labelledBy={`${p.prefix}-step-title`}><Body {...p} /></Sheet>;
}

function Body({ prefix, onClose, mode, title, options, currentId, onPick, onAddNew, days, when, skip, onRemove, onEditProduct, noProduct, choiceLabel, extra }: StepSheetProps) {
  const { t, i18n } = useTranslation();
  const [byDays, setByDays] = useState(!!days?.value?.length);
  const [moreOpts, setMoreOpts] = useState(false);
  const names = weekdayNames(i18n.language);
  const currentOpt = currentId ? options.find((o) => o.id === currentId) : undefined;
  const collapseOpts = mode === 'edit' && !!currentOpt && !choiceLabel;
  const shownOpts = collapseOpts && !moreOpts ? [currentOpt] : options;
  return (
    <div className="sheet__body rt-step-sheet" data-testid={`${prefix}-step-sheet`}>
      <div className="sheet__head">
        <h2 id={`${prefix}-step-title`} className="ui-card__title">{title}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {extra}
      {!noProduct && <div className="field">
        <span className="field__label">{choiceLabel ?? t('routine.step.product')}</span>
        <div className="ui-chips" role="group" aria-label={choiceLabel ?? t('routine.step.product')}>
          {shownOpts.map((o) => <Chip key={o.id} active={o.id === currentId} onClick={() => { if (o.id !== currentId) onPick(o.id); if (mode === 'add') onClose(); }} data-testid={`${prefix}-step-option`}>{o.name}</Chip>)}
          {(!collapseOpts || moreOpts) && !choiceLabel && <Chip onClick={onAddNew} data-testid={`${prefix}-step-new`}><Plus className="quick__plus" aria-hidden="true" />{t('routine.step.addNew')}</Chip>}
        </div>
        {collapseOpts && (
          <Disclosure open={moreOpts} onToggle={() => setMoreOpts((v) => !v)} testId={`${prefix}-step-more`}>{t('nav.more')}</Disclosure>
        )}
      </div>}
      {mode === 'edit' && when && (
        <div className="field">
          <span className="field__label" id={`${prefix}-step-when-l`}>{t('routine.editor.when')}</span>
          <Segmented<'am' | 'pm'> labelledBy={`${prefix}-step-when-l`} value={when.value} onChange={(v) => { if (v !== when.value) when.onChange(v); }}
            options={[{ value: 'am', label: t('routine.editor.morning'), testId: `${prefix}-step-am` }, { value: 'pm', label: t('routine.editor.evening'), testId: `${prefix}-step-pm` }]} />
        </div>
      )}
      {mode === 'edit' && days && (
        <div className="field">
          <span className="field__label" id={`${prefix}-step-days-l`}>{t('routine.editor.days')}</span>
          <Segmented<'every' | 'days'> labelledBy={`${prefix}-step-days-l`} value={byDays ? 'days' : 'every'} onChange={(v) => { setByDays(v === 'days'); if (v === 'every') days.onChange(undefined); }}
            options={[{ value: 'every', label: days.autoText ?? t('routine.editor.everyDay'), testId: `${prefix}-step-every` }, { value: 'days', label: t('routine.editor.days'), testId: `${prefix}-step-bydays` }]} />
          {byDays && (
            <div className="rt-edit__chips" role="group" aria-label={t('routine.editor.days')} data-testid={`${prefix}-step-daychips`}>
              {names.map((n, d) => <Chip key={d} active={!!days.value?.includes(d + 1)} onClick={() => days.onChange(toggleWeekday(days.value ?? [], d + 1))} data-testid={`${prefix}-step-day-${d + 1}`}>{n}</Chip>)}
            </div>
          )}
        </div>
      )}
      {mode === 'edit' && skip && <Button block onClick={() => { skip.onToggle(); onClose(); }} aria-pressed={skip.skipped} data-testid={`${prefix}-step-skip`}><CircleMinus className="nav-icon" aria-hidden="true" />{t(skip.skipped ? 'routine.unskip' : 'routine.skip')}</Button>}
      {mode === 'edit' && onEditProduct && <Button block onClick={onEditProduct} data-testid={`${prefix}-step-edit-product`}><Pencil className="nav-icon" aria-hidden="true" />{t('routine.step.editProduct')}</Button>}
      {mode === 'edit' && onRemove && <div className="sheet__actions"><RemoveButton onClick={() => { onClose(); onRemove(); }} data-testid={`${prefix}-step-remove`} /></div>}
    </div>
  );
}
