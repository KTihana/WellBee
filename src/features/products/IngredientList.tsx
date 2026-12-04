import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, TriangleAlert, X } from 'lucide-react';
import { FUNCTIONS, helperFunction, type FnId } from '../../lib/products/helpers.ts';
import { knowledgeFor, loadKnowledge, sourceLabel, sourceUrl, text } from '../../lib/products/knowledge.ts';
import type { CatalogKind, KnowledgeEntry } from '../../lib/products/types.ts';
import './strings.ts';

/**
 * A product's ingredients in label order, as one running list. The ones we have sourced information on are highlighted (the same pill everywhere);
 * hover or focus on desktop, tap on the phone, opens a small popover: what it does, good for, heads-up, source. The popover floats over the page and
 * never changes the size of the card or sheet it sits in.
 */
export function IngredientList({ ingredients, kind }: { ingredients: readonly string[]; kind: CatalogKind }) {
  const { t, i18n } = useTranslation();
  const [kb, setKb] = useState<KnowledgeEntry[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const popId = useId();
  const born = useRef(Date.now());
  useEffect(() => { let on = true; void loadKnowledge().then((k) => { if (on) setKb(k); }).catch(() => undefined); return () => { on = false; }; }, []);
  const rows = useMemo(() => ingredients.map((name) => { const entry = kb ? knowledgeFor(name, kind, kb) : null; return { name, entry, helper: entry || !kb ? null : helperFunction(name) }; }), [ingredients, kb, kind]);
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    if (open === null) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.('[data-ing-wrap]')) close(); };
    document.addEventListener('keydown', key, true);
    document.addEventListener('pointerdown', away);
    return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', away); };
  }, [open, close]);

  const sel = open === null ? null : rows[open] ?? null;
  const card: PopCard | null = !sel ? null : sel.entry ? { title: text(sel.entry.label, i18n.language), does: text(sel.entry.does, i18n.language), good: text(sel.entry.good, i18n.language), caution: sel.entry.caution ? text(sel.entry.caution, i18n.language) : undefined, source: sel.entry.sources[0] ? { href: sourceUrl(sel.entry.sources[0]), label: sourceLabel(sel.entry.sources[0]) } : undefined } : sel.helper ? { title: sel.name, does: text(FUNCTIONS[sel.helper as FnId].line, i18n.language), fn: text(FUNCTIONS[sel.helper as FnId].label, i18n.language) } : null;
  return (
    <div className="prod-ings" ref={wrap} data-ing-wrap data-testid="prod-ings">
      <p className="prod-ings__text">
        {rows.map((r, i) => (
          <Fragment key={`${r.name}-${i}`}>
            {r.entry || r.helper ? (
              <button type="button" className={`prod-ing${r.entry?.flag ? ' prod-ing--caution' : ''}${r.helper ? ' prod-ing--helper' : ''}${open === i ? ' prod-ing--on' : ''}`} data-ing={i} data-testid={r.helper ? 'prod-ing-helper' : 'prod-ing-known'}
                aria-expanded={open === i} aria-controls={open === i ? popId : undefined} aria-label={t('prod.known', { name: r.name })}
                onClick={() => { if (Date.now() - born.current < 400) return; setOpen(open === i ? null : i); }}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') { window.clearTimeout(hoverTimer.current); setOpen(i); } }}
                onPointerLeave={(e) => { if (e.pointerType === 'mouse') { hoverTimer.current = window.setTimeout(close, 180); } }}>
                {r.name}
              </button>
            ) : <span className="prod-ing-plain">{r.name}</span>}
            {i < rows.length - 1 ? ', ' : ''}
          </Fragment>
        ))}
      </p>
      {card && open !== null && (
        <Popover id={popId} card={card} anchor={wrap.current?.querySelector<HTMLElement>(`[data-ing="${open}"]`) ?? null} wrap={wrap.current}
          onClose={close} onEnter={() => window.clearTimeout(hoverTimer.current)} onLeave={() => { hoverTimer.current = window.setTimeout(close, 180); }} />
      )}
    </div>
  );
}

interface PopCard { title: string; does: string; good?: string; caution?: string; fn?: string; source?: { href: string; label: string } }

function Popover({ id, card, anchor, wrap, onClose, onEnter, onLeave }: { id: string; card: PopCard; anchor: HTMLElement | null; wrap: HTMLElement | null; onClose: () => void; onEnter: () => void; onLeave: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; flip: boolean } | null>(null);
  // place under the word (above when there is no room below), clamped to the list's width; measured, never taking layout space
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !anchor || !wrap) return;
    const w = wrap.getBoundingClientRect(), a = anchor.getBoundingClientRect(), p = el.getBoundingClientRect();
    const left = Math.max(0, Math.min(a.left - w.left, w.width - p.width));
    const below = a.bottom - w.top + 6;
    const box = wrap.closest('dialog')?.getBoundingClientRect();
    const bottom = box ? Math.min(box.bottom, window.innerHeight) : window.innerHeight;
    const topEdge = box ? Math.max(box.top, 0) : 0;
    const roomBelow = bottom - a.bottom - 12, roomAbove = a.top - topEdge - 12;
    const flip = roomBelow < p.height && roomAbove >= p.height;
    // below the word; above when only there is room; when neither fits, pinned inside the sheet's lower edge (it may cover the word)
    const top = flip ? a.top - w.top - p.height - 6 : roomBelow >= p.height ? below : Math.max(topEdge - w.top, bottom - w.top - p.height - 8);
    setPos({ left, top, flip });
  }, [anchor, wrap, card]);
  return (
    <div ref={ref} id={id} className="prod-pop" role="dialog" aria-label={card.title} data-testid="prod-pop" data-flip={pos?.flip ? '1' : undefined}
      style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }} onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <div className="prod-pop__head">
        <strong className="prod-pop__title">{card.title}</strong>
        <button type="button" className="prod-pop__x" onClick={onClose} aria-label={t('prod.closePop')}><X className="nav-icon" aria-hidden="true" /></button>
      </div>
      <p className="prod-pop__does">{card.does}</p>
      {card.fn && <p className="prod-pop__line"><span className="prod-pop__k">{t('prod.function')}</span> {card.fn}</p>}
      {card.good && <p className="prod-pop__line"><span className="prod-pop__k">{t('prod.good')}</span> {card.good}</p>}
      {card.caution && <p className="prod-pop__line prod-pop__warn"><TriangleAlert className="nav-icon" aria-hidden="true" /><span><span className="prod-pop__k">{t('prod.caution')}</span> {card.caution}</span></p>}
      {card.source && <a className="prod-pop__src" href={card.source.href} target="_blank" rel="noopener noreferrer" data-testid="prod-pop-source">{t('prod.source')}: {card.source.label}<ExternalLink className="nav-icon" aria-hidden="true" /></a>}
    </div>
  );
}
