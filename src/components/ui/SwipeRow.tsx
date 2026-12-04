import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';

/** Width of the swipe-revealed Remove button (two tap targets). */
const REVEAL = 88;
/** Fraction of the row width a swipe must pass to remove straight away. */
const FULL_SWIPE = 0.6;

interface Props {
  /** id used by the parent to keep only one row open */
  id: string; revealed: boolean; setRevealed: (id: string | null) => void;
  onRemove: () => void;
  /** accessible name of the item, for "Remove <item>" */
  label: string;
  /** a drag is running elsewhere: ignore swipes */
  busy?: boolean;
  /** swallow the click that ends a drag */
  guard?: { current: boolean };
  frontRef?: Ref<HTMLDivElement>;
  frontProps?: HTMLAttributes<HTMLDivElement>;
  className?: string; testId?: string;
  children: ReactNode;
}

/**
 * The one remove pattern for logged rows: swipe left on touch (reveal Remove, or swipe far to remove), a hover/focus
 * trash icon on desktop, Delete key. The parent shows the Undo toast. Children are the row content (a button).
 */
export function SwipeRow({ id, revealed, setRevealed, onRemove, label, busy, guard, frontRef, frontProps, className = '', testId, children }: Props) {
  const { t } = useTranslation();
  const [live, setLive] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const front = useRef<HTMLDivElement | null>(null);
  const g = useRef<{ id: number; sx: number; sy: number; base: number; mode: '' | 'swipe' | 'scroll' } | null>(null);
  const swiped = useRef(false);
  const x = leaving ? -(front.current?.offsetWidth ?? REVEAL) : live ?? (revealed ? -REVEAL : 0);

  useEffect(() => {
    if (!revealed) return;
    const off = (ev: PointerEvent) => { if (!(ev.target as Element).closest?.(`.entry[data-id="${id}"]`)) setRevealed(null); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [revealed, id, setRevealed]);

  const down = (ev: React.PointerEvent) => {
    if (ev.pointerType !== 'touch' || busy || leaving) return;
    g.current = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, base: revealed ? -REVEAL : 0, mode: '' };
  };
  const move = (ev: React.PointerEvent) => {
    const s = g.current;
    if (!s || s.id !== ev.pointerId) return;
    if (busy) { g.current = null; setLive(null); return; }
    const dx = ev.clientX - s.sx, dy = ev.clientY - s.sy;
    if (!s.mode) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) { s.mode = 'swipe'; front.current?.setPointerCapture(ev.pointerId); }
      else if (Math.abs(dy) > 10) s.mode = 'scroll';
    }
    if (s.mode === 'swipe') setLive(Math.min(0, Math.max(-(front.current?.offsetWidth ?? REVEAL), s.base + dx)));
  };
  const up = (ev: React.PointerEvent) => {
    const s = g.current;
    if (!s || s.id !== ev.pointerId) return;
    g.current = null;
    if (s.mode !== 'swipe') return;
    swiped.current = true; setTimeout(() => { swiped.current = false; }, 60);
    const w = front.current?.offsetWidth ?? REVEAL;
    const at = live ?? 0;
    setLive(null);
    if (at < -w * FULL_SWIPE) { setLeaving(true); setTimeout(onRemove, 160); }
    else setRevealed(at < -REVEAL / 2 ? id : null);
  };
  const cancel = () => { g.current = null; setLive(null); };
  /** A click that ends a swipe or a drag is not a tap; a tap on an open row just closes it. */
  const clickCapture = (ev: React.MouseEvent) => {
    if (swiped.current || guard?.current) { ev.stopPropagation(); return; }
    if (revealed) { ev.stopPropagation(); setRevealed(null); }
  };
  const key = (ev: React.KeyboardEvent) => { if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); onRemove(); } };

  return (
    <div className={`entry ${className}`} data-id={id} data-testid={testId}>
      <button type="button" className="entry__remove" style={{ width: Math.max(0, -x) }} tabIndex={revealed ? 0 : -1} data-open={x < 0 || undefined} onClick={onRemove} data-nodrag data-testid="swipe-remove">
        <Trash2 className="nav-icon" aria-hidden="true" /><span>{t('food.remove')}</span>
      </button>
      <div {...frontProps} ref={(n) => { front.current = n; if (typeof frontRef === 'function') frontRef(n); else if (frontRef) (frontRef as { current: HTMLDivElement | null }).current = n; }}
        className={`entry__front${live === null ? ' entry__front--settle' : ''}`} style={{ transform: x ? `translateX(${x}px)` : undefined }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClickCapture={clickCapture} onKeyDown={key}>
        {children}
        <button type="button" className="entry__x" aria-label={t('food.removeItem', { name: label })} onClick={onRemove} data-nodrag data-testid="hover-remove"><Trash2 className="nav-icon" aria-hidden="true" /></button>
      </div>
    </div>
  );
}
