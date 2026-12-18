import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Undo2 } from 'lucide-react';
import '../../lib/log/strings.ts';
import { TOAST_MS, useToast } from '../../lib/log/toast.ts';

/** Global themed toast: "Saved  Undo". Polite live region; sits above the FAB / bottom bar; pauses while focused or hovered. */
export function ToastHost() {
  const { t } = useTranslation();
  const toast = useToast((s) => s.toast);
  const show = useToast((s) => s.show);
  const dismiss = useToast((s) => s.dismiss);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number>(undefined);

  useEffect(() => {
    setPaused(false);
  }, [toast?.id]);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!toast || (paused && toast.undo)) return;
    const ms = toast.undo ? TOAST_MS : toast.message === t('log.undone') ? 900 : 1400;
    timer.current = window.setTimeout(dismiss, ms);
    return () => window.clearTimeout(timer.current);
  }, [toast, paused, dismiss, t]);

  const undo = async () => {
    const u = toast?.undo;
    if (!u) return;
    const ok = await u.undo();
    show(ok ? t('log.undone') : t('log.error'));
  };

  return (
    <div className="toast-host" role="status" aria-live="polite" aria-atomic="true">
      {toast && (
        <div key={toast.id} className={toast.undo ? 'snack' : 'snack snack--plain'} data-testid="toast"
          onPointerEnter={toast.undo ? () => setPaused(true) : undefined} onPointerLeave={toast.undo ? () => setPaused(false) : undefined}
          onFocus={toast.undo ? () => setPaused(true) : undefined} onBlur={toast.undo ? () => setPaused(false) : undefined}>
          <span className="snack__text">{toast.message}</span>
          {toast.undo && (
            <button type="button" className="snack__action" onClick={undo}>
              <Undo2 className="snack__icon" aria-hidden="true" />{t('log.undo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
