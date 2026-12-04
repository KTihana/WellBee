import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const HOLD_MS = 250;
export interface DragPos { list: string; i: number }
export interface DragState { from: DragPos; over: DragPos }

/**
 * Hold-and-drag for step rows (mouse: press and move; touch: hold, then move). Rows carry `data-dl` (their list) and `data-di` (their index); the drop is read from
 * the row under the pointer, so a row of ANOTHER list (Morning <-> Evening) or the "Add step" row at the end of a list (its index = the list length) both work.
 * `cross` = rows may be dropped into another list. Buttons marked `data-nodrag` (ticks, chevrons) never start a drag. Pointer-down stops at the row, so the card
 * stack's own card drag does not start from a step. Alt + Up / Down moves a step with the keyboard.
 */
export function useRowDrag(onDrop: (from: DragPos, to: DragPos) => void, opts: { cross: boolean; lengthOf: (list: string) => number }) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const cleanup = useRef<() => void>(() => undefined);
  const last = useRef(0);
  const cb = useRef({ onDrop, opts }); cb.current = { onDrop, opts };
  useEffect(() => () => cleanup.current(), []);

  const down = (e: PointerEvent, from: DragPos) => {
    if ((e.target as HTMLElement).closest('[data-nodrag]')) return;
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cleanup.current();
    const sx = e.clientX, sy = e.clientY, touch = e.pointerType !== 'mouse';
    let started = false, over: DragPos = from, timer = 0;
    const at = (x: number, y: number): DragPos => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-di]');
      if (!el) return over;
      const list = el.dataset.dl ?? from.list;
      if (!cb.current.opts.cross && list !== from.list) return over;
      return { list, i: Number(el.dataset.di) };
    };
    const begin = () => { started = true; setDrag({ from, over: from }); };
    const stopScroll = (ev: TouchEvent) => { if (started) ev.preventDefault(); };
    const move = (ev: globalThis.PointerEvent) => {
      const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
      if (!started) { if (touch) { if (dist > 8) end(false); return; } if (dist > 6) begin(); else return; }
      over = at(ev.clientX, ev.clientY); setDrag({ from, over });
    };
    const end = (drop: boolean) => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('touchmove', stopScroll);
      cleanup.current = () => undefined;
      if (started) { setDrag(null); last.current = Date.now(); }
      if (drop && started && (over.list !== from.list || over.i !== from.i)) cb.current.onDrop(from, over);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
    window.addEventListener('touchmove', stopScroll, { passive: false });
    if (touch) timer = window.setTimeout(begin, HOLD_MS);
    cleanup.current = () => end(false);
  };
  const key = (e: KeyboardEvent, from: DragPos) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const j = from.i + (e.key === 'ArrowDown' ? 1 : -1);
    if (j < 0 || j >= cb.current.opts.lengthOf(from.list)) return;
    cb.current.onDrop(from, { list: from.list, i: j });
  };

  /** Props for a row (spread onto the `li`). */
  const rowProps = (list: string, i: number) => ({
    'data-dl': list, 'data-di': i,
    'data-drag': (drag?.from.list === list && drag.from.i === i) || undefined,
    'data-over': (drag && drag.over.list === list && drag.over.i === i && !(drag.from.list === list && drag.from.i === i)) || undefined,
    onPointerDown: (e: PointerEvent) => down(e, { list, i }),
    onKeyDown: (e: KeyboardEvent) => key(e, { list, i }),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    /** a click that ends a drag is not a tap */
    onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => { if (Date.now() - last.current < 350) { e.stopPropagation(); e.preventDefault(); } },
  });
  /** The "Add step" row at the end of a list is a drop target for the end of the list. */
  const endProps = (list: string) => ({ 'data-dl': list, 'data-di': cb.current.opts.lengthOf(list), 'data-over': (drag && drag.over.list === list && drag.over.i === cb.current.opts.lengthOf(list)) || undefined });
  return { drag, rowProps, endProps };
}
