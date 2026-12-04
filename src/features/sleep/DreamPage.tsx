import { useEffect, useRef, type TouchEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Dream } from '../../lib/db/entities.ts';
import '@fontsource/caveat/latin-500.css';
import '@fontsource/caveat/latin-700.css';
import '@fontsource/caveat/latin-ext-500.css';
import '@fontsource/caveat/latin-ext-700.css';
import './dreamStrings.ts';

/** A dream as journal text: the saved title, else a first line that is followed by more lines; the rest is the body. */
export function pageText(d: Dream): { title: string; body: string } {
  const lines = d.text.split('\n');
  if (d.title) return { title: d.title, body: d.text.trim() };
  const first = lines.findIndex((l) => l.trim());
  if (first >= 0 && lines.slice(first + 1).some((l) => l.trim())) return { title: lines[first].trim(), body: lines.slice(first + 1).join('\n').trim() };
  return { title: '', body: d.text.trim() };
}

interface TabsProps { days: string[]; has: (d: string) => boolean; current?: string; onPick: (d: string) => void; label: (d: string) => string; letter: (d: string) => string }

/** The week's day tabs on the page edge: every day is tappable; days with a dream are tinted, the current day is filled. */
export function JournalTabs({ days, has, current, onPick, label, letter }: TabsProps) {
  const { t } = useTranslation();
  return (
    <div className="journal__tabs" role="group" aria-label={t('sleep.diary.title')}>
      {days.map((d) => {
        const hit = has(d), on = current === d;
        return <button key={d} type="button" className={`journal__tab${hit ? ' has' : ''}${on ? ' on' : ''}`} aria-current={on || undefined}
          aria-label={t('sleep.diary.dayTab', { date: label(d) })} onClick={() => onPick(d)}>{letter(d)}</button>;
      })}
    </div>
  );
}

type Link = { label: string; onClick: () => void; aria: string };

/** Swipe left / right on the journal and the arrow keys (when not typing) flip the page like the footer links. */
export function useFlip(prev?: Link, next?: Link) {
  const p = useRef(prev); p.current = prev;
  const n = useRef(next); n.current = next;
  const from = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector('dialog[open]')) return;
      (e.key === 'ArrowLeft' ? p.current : n.current)?.onClick();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return {
    onTouchStart: (e: TouchEvent) => { const t = e.touches[0]; from.current = { x: t.clientX, y: t.clientY }; },
    onTouchEnd: (e: TouchEvent) => {
      const a = from.current, t = e.changedTouches[0]; from.current = null;
      if (!a || window.getSelection()?.toString()) return;
      const dx = t.clientX - a.x, dy = t.clientY - a.y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 40) (dx > 0 ? p.current : n.current)?.onClick();
    },
  };
}
