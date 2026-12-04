import { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

/**
 * The one confirm sheet (docs/ui-consistency.md "Delete: one pattern", rule 6): used only where a removal cannot be undone
 * (DNA data, sync device). Title, one sentence, then Cancel and the red Trash2 "Remove" button. Everything else uses Undo.
 */
export function ConfirmSheet({ title, text, cancelLabel, confirmLabel, busy, onCancel, onConfirm, testId }: {
  title: string; text: string; cancelLabel: string; confirmLabel: string; busy?: boolean; onCancel: () => void; onConfirm: () => void; testId?: string;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className="sheet" role="alertdialog" aria-labelledby="confirm-title" onClose={onCancel} onClick={(e) => { if (e.target === ref.current) onCancel(); }} data-testid={testId}>
      <div className="sheet__body">
        <div className="sheet__head">
          <h2 id="confirm-title" className="ui-card__title">{title}</h2>
        </div>
        <p className="sheet__note ui-muted">{text}</p>
        <div className="sheet__actions">
          <Button onClick={onCancel}>{cancelLabel || t('common.close')}</Button>
          <Button variant="primary" className="ui-btn--danger" disabled={busy} onClick={onConfirm} data-testid={testId ? `${testId}-yes` : undefined}>
            <Trash2 className="nav-icon" aria-hidden="true" />{confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
