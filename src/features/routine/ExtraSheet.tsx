import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip, CloseButton, RemoveButton, Segmented } from '../../components/ui';
import { toggleWeekday } from '../../lib/careDays.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { weekdayNames } from './dates.ts';
import './strings.ts';

export interface EditExtra { id: string; name: string; weekdays: number[]; when?: 'am' | 'pm'; ids: string[] }

/** An extra routine (a weekly mask, body care) as one small sheet: name, days, Morning / Evening (skin), products, done today, Remove. Every change saves at once. */
export function ExtraSheet({ prefix, x, onClose, shelf, hasWhen, onSave, onRemove, done, onDone }: {
  prefix: string; x: EditExtra | null; onClose: () => void; shelf: { id: string; name: string }[]; hasWhen: boolean;
  onSave: (patch: Partial<Omit<EditExtra, 'id'>>) => void; onRemove: () => void; done?: boolean; onDone?: () => void;
}) {
  return <Sheet open={!!x} onClose={onClose} labelledBy={`${prefix}-extra-title`}>{x && <Body prefix={prefix} x={x} onClose={onClose} shelf={shelf} hasWhen={hasWhen} onSave={onSave} onRemove={onRemove} done={done} onDone={onDone} />}</Sheet>;
}

function Body({ prefix, x, onClose, shelf, hasWhen, onSave, onRemove, done, onDone }: { prefix: string; x: EditExtra; onClose: () => void; shelf: { id: string; name: string }[]; hasWhen: boolean; onSave: (patch: Partial<Omit<EditExtra, 'id'>>) => void; onRemove: () => void; done?: boolean; onDone?: () => void }) {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState(x.name);
  useEffect(() => setName(x.name), [x.name]);
  const names = weekdayNames(i18n.language);
  const commit = () => { const n = name.trim(); if (n && n !== x.name) onSave({ name: n }); else setName(x.name); };
  return (
    <div className="sheet__body rt-step-sheet" data-testid={`${prefix}-extra`}>
      <div className="sheet__head">
        <h2 id={`${prefix}-extra-title`} className="ui-card__title">{x.name}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${prefix}-extra-name-${x.id}`}>{t('routine.editor.name')}</label>
        <input id={`${prefix}-extra-name-${x.id}`} className="ui-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} data-testid={`${prefix}-extra-name`} />
      </div>
      {onDone && <Chip active={!!done} onClick={onDone} data-testid={`${prefix}-extra-done`}>{t('routine.editor.doneToday')}</Chip>}
      <div className="field">
        <span className="field__label">{t('routine.editor.days')}</span>
        <div className="rt-edit__chips" role="group" aria-label={t('routine.editor.days')}>
          {names.map((n, d) => <Chip key={d} active={x.weekdays.includes(d + 1)} onClick={() => onSave({ weekdays: toggleWeekday(x.weekdays, d + 1) })} data-testid={`${prefix}-extra-day-${d + 1}`}>{n}</Chip>)}
        </div>
      </div>
      {hasWhen && (
        <div className="field">
          <span className="field__label" id={`${prefix}-extra-when-${x.id}`}>{t('routine.editor.when')}</span>
          <Segmented<'am' | 'pm'> labelledBy={`${prefix}-extra-when-${x.id}`} value={x.when ?? 'pm'} onChange={(v) => onSave({ when: v })}
            options={[{ value: 'am', label: t('routine.editor.morning'), testId: `${prefix}-extra-am` }, { value: 'pm', label: t('routine.editor.evening'), testId: `${prefix}-extra-pm` }]} />
        </div>
      )}
      {shelf.length > 0 && (
        <div className="field">
          <span className="field__label">{t('routine.editor.products')}</span>
          <div className="ui-chips">
            {shelf.map((p) => <Chip key={p.id} active={x.ids.includes(p.id)} onClick={() => onSave({ ids: x.ids.includes(p.id) ? x.ids.filter((i) => i !== p.id) : [...x.ids, p.id] })}>{p.name}</Chip>)}
          </div>
        </div>
      )}
      <div className="sheet__actions"><RemoveButton onClick={() => { onClose(); onRemove(); }} data-testid={`${prefix}-extra-remove`} /></div>
    </div>
  );
}
