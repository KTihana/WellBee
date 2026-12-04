import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Dna } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { EvidenceBadge } from '../../features/dna/parts.tsx';
import type { DnaMarkerRef } from '../../features/dna/changeFor.ts';
import '../../features/dna/badgeStrings.ts';
import '../../features/dna/dna.css';

interface Props {
  /** genes behind the change (from `dnaChangeFor`); nothing is drawn when empty, so callers never need their own "has DNA" check */
  markers: DnaMarkerRef[];
  /** the default and the DNA value, already formatted with their unit ("7 glasses", "8 h before bed", "23:00") */
  from: string; to: string;
}

/**
 * The one DNA badge: a tiny helix next to a value that your DNA changed. Tap opens a small popover (not a sheet) with
 * "Default A → B with your DNA", the gene chip(s), their evidence and a link to the marker in Me > DNA.
 * The icon is 16px, the tap area 44px, and it takes only 16px of layout (negative margin), so it never shifts anything.
 */
export function DnaBadge({ markers, from, to }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({});
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();

  // place under the badge (above when there is no room), clamped to the page margins by CSS
  useLayoutEffect(() => {
    if (!open || !btn.current || !pop.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = pop.current.offsetHeight;
    const below = r.bottom + h <= window.innerHeight || r.top < h;
    setPos({ '--pop-x': `${r.left + r.width / 2}px`, ...(below ? { '--pop-top': `${r.bottom}px` } : { '--pop-top': `${r.top - h}px` }) } as CSSProperties);
    pop.current.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const away = (e: PointerEvent) => { const n = e.target as Node; if (!pop.current?.contains(n) && !btn.current?.contains(n)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.current?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key);
      window.removeEventListener('resize', close); window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  if (!markers.length) return null;
  return (
    <>
      <button ref={btn} type="button" className="dna-pin" aria-label={t('dnaBadge.label')} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)} data-testid="dna-badge">
        <Dna className="dna-pin__icon" aria-hidden="true" />
      </button>
      {open && createPortal(
        <div ref={pop} id={id} className="dna-pop" role="dialog" aria-label={t('dnaBadge.label')} tabIndex={-1} style={pos} data-testid="dna-pop">
          <p className="dna-pop__line">{t('dnaBadge.change', { from, to })}</p>
          <ul className="dna-pop__list">
            {markers.map((m) => (
              <li key={m.id}>
                <Link className="dna-pop__marker" to={`/dna?m=${encodeURIComponent(m.id)}`} onClick={() => setOpen(false)}>
                  <span className="dna-pop__gene"><b>{m.gene}</b>{m.genotype.length <= 3 && <span>{m.genotype}</span>}</span>
                  <EvidenceBadge level={m.evidence} />
                  <span className="dna-pop__see">{t('dnaBadge.see')}<ChevronRight className="dna-pop__chev" aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="ui-muted dna-pop__note">{t('dnaBadge.note')}</p>
        </div>, document.body)}
    </>
  );
}
