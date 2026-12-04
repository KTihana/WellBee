import { useEffect, useRef, type ReactNode } from 'react';

/** Native <dialog> bottom sheet (phone) / dialog (desktop), same look as the LogEditor (`.sheet`). */
export function Sheet({ open, onClose, labelledBy, className = '', children }: { open: boolean; onClose: () => void; labelledBy: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); d.querySelector<HTMLElement>('[data-autofocus]')?.focus(); } /* the field marked data-autofocus gets the keyboard at once */
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`sheet ${className}`.trim()} aria-labelledby={labelledBy} onClose={(e) => { if (e.target === ref.current) onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open ? children : null}
    </dialog>
  );
}
