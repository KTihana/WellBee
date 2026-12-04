import { useEffect, useId, useRef, useState } from 'react';
import { RemoveButton } from '../../components/ui';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import '../../lib/log/strings.ts';
import type { EntityVersion } from '../../lib/db/entities.ts';
import { Button, CloseButton, Disclosure, TimeField } from '../ui';

export interface FieldDef {
  key: string;
  label: string;
  type: 'number' | 'text' | 'time' | 'date' | 'textarea' | 'select' | 'readonly';
  unit?: string;
  min?: number; max?: number; step?: number;
  options?: { value: string; label: string }[];
  /** Hidden behind "More" until wanted (simplicity rule: only essentials up front). */
  more?: boolean;
}
type Values = Record<string, unknown>;

interface Props {
  open: boolean;
  title: string;
  fields: FieldDef[];
  /** Current values (edit) or defaults (new). */
  values: Values;
  /** Previous versions of the record (newest first), shown under More. */
  history?: EntityVersion[];
  onSave: (values: Values) => void;
  /** Present for an existing record: shows Delete with a confirmation step. */
  onDelete?: () => void;
  onClose: () => void;
}

const show = (v: unknown) => (v === undefined || v === null || v === '' ? '-' : String(v));

/** Reusable editor for any record: bottom sheet on phone, dialog on desktop. Schema-driven; essentials first, rest behind "More". */
export function LogEditor({ open, title, fields, values, history = [], onSave, onDelete, onClose }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const uid = useId();
  const [draft, setDraft] = useState<Values>(values);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setDraft(values); setMore(false); d.showModal(); }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const essentials = fields.filter((f) => !f.more);
  const extras = fields.filter((f) => f.more);
  const hasMore = extras.length > 0 || history.length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const out: Values = { ...values };
    for (const f of fields) {
      if (f.type === 'readonly') continue;
      const raw = draft[f.key];
      out[f.key] = f.type === 'number' ? (raw === '' || raw === undefined ? undefined : Number(raw)) : raw === '' ? undefined : raw;
    }
    onSave(out);
  };

  const field = (f: FieldDef) => {
    const id = `${uid}-${f.key}`;
    const val = (draft[f.key] ?? '') as string | number;
    const set = (v: string) => setDraft((d) => ({ ...d, [f.key]: v }));
    if (f.type === 'readonly') return (
      <div className="field" key={f.key}>
        <span className="field__label">{f.label}</span>
        <span className="ui-muted field__static">{String(values[f.key] ?? '')}</span>
      </div>
    );
    return (
      <div className="field" key={f.key}>
        <label htmlFor={id} className="field__label">{f.label}{f.unit ? ` (${f.unit})` : ''}</label>
        {f.type === 'time' ? <TimeField id={id} allowEmpty value={String(val)} onChange={set} />
          : f.type === 'textarea' ? <textarea id={id} className="ui-input field__input field__input--area" value={val} onChange={(e) => set(e.target.value)} />
          : f.type === 'select' ? (
            <select id={id} className="ui-input field__input" value={val} onChange={(e) => set(e.target.value)}>
              {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : <input id={id} className="ui-input field__input" type={f.type} inputMode={f.type === 'number' ? 'decimal' : undefined}
            min={f.min} max={f.max} step={f.step} value={val} onChange={(e) => set(e.target.value)} />}
      </div>
    );
  };

  const label = (k: string) => fields.find((f) => f.key === k)?.label ?? k;
  const changes = history.map((v, i) => {
    const newer = i === 0 ? values : history[i - 1].data;
    const lines = Object.keys({ ...v.data, ...newer })
      .filter((k) => fields.some((f) => f.key === k) && JSON.stringify(v.data[k]) !== JSON.stringify(newer[k]))
      .map((k) => `${label(k)}: ${show(v.data[k])} → ${show(newer[k])}`);
    return { at: v.at, lines };
  }).filter((c) => c.lines.length);

  return (
    <dialog ref={ref} className="sheet" aria-labelledby={`${uid}-t`} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <form className="sheet__body" onSubmit={submit}>
        <div className="sheet__head">
          <h2 id={`${uid}-t`} className="ui-card__title">{title}</h2>
          <CloseButton onClick={onClose} />
        </div>
        {essentials.map(field)}
        {hasMore && (
          <Disclosure open={more} onToggle={() => setMore(!more)}>{more ? t('log.less') : t('log.more')}</Disclosure>
        )}
        {more && (
          <div className="sheet__extra">
            {extras.map(field)}
            {history.length > 0 && (
              <section aria-label={t('log.history')}>
                <div className="ui-card__title">{t('log.history')}</div>
                {changes.length === 0 ? <p className="ui-muted sheet__note">{t('log.noHistory')}</p> : (
                  <ul className="history">
                    {changes.map((c) => (
                      <li key={c.at}>
                        <span className="ui-muted">{format(new Date(c.at), 'd MMM HH:mm')}</span>
                        {c.lines.map((l) => <span key={l}>{l}</span>)}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>
        )}
        <div className="sheet__actions">
          {onDelete && (
            <RemoveButton onClick={onDelete} />
          )}
          <Button type="submit" variant="primary" className="sheet__save">{t('log.save')}</Button>
        </div>
      </form>
    </dialog>
  );
}
