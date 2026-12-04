import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Button, Card, Disclosure, SwipeRow } from '../../components/ui';
import type { DateKey, SkinProduct } from '../../lib/db/entities.ts';
import { RULE_SOURCES } from '../../lib/skin/layering.ts';
import { daysSince, treatNudge, usesLeft, type MaskUse } from '../../lib/skin/masks.ts';
import { Shelf, type ShelfRow } from '../routine/Shelf.tsx';
import { useProductsPanel, fullName, type PanelParts } from '../products/ProductsPanel.tsx';
import { SkinWarnings } from '../products/SkinWarnings.tsx';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import { removeUse, usedTonight } from './maskActions.ts';
import { removeProduct } from './actions.ts';
import type { Skin } from './hooks.ts';
import ProductSheet from './ProductSheet.tsx';
import './maskStrings.ts';
import './moreStrings.ts';

const nameOf = (p: SkinProduct): string => fullName(p.name, p.info?.brand);

/** The "Face masks" section at the end of Skin care > Products: the mask shelf and, once a mask exists, when each was last used. Masks are treats, never in the routine or the Plan. */
export function useMasksSection(skin: Skin, selectedDate?: DateKey, onDateChange?: (d: DateKey) => void): { shelf: ReactNode; history: ReactNode; sheets: ReactNode } {
  const [date, setDate] = useState<DateKey>(selectedDate ?? skin.today);
  const pickDate = (d: DateKey) => { setDate(d); onDateChange?.(d); };
  const prevSelected = useRef(selectedDate);
  useEffect(() => {
    if (selectedDate && selectedDate !== prevSelected.current) {
      setDate(selectedDate <= skin.today ? selectedDate : skin.today);
      prevSelected.current = selectedDate;
    }
  }, [selectedDate, skin.today]);
  const prevToday = useRef(skin.today);
  useEffect(() => {
    if (prevToday.current !== skin.today) {
      if (date === prevToday.current || date > skin.today) setDate(skin.today);
      prevToday.current = skin.today;
    }
  }, [skin.today, date]);
  const parts = useMasksShelf(skin, date);
  return { shelf: parts.shelf, history: null as React.ReactNode, sheets: parts.sheets };
}

function useMasksShelf(skin: Skin, date: DateKey): PanelParts {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<{ product: SkinProduct | null } | null>(null);
  const rows: ShelfRow[] = skin.masks.map((p) => ({
    id: p.id, name: nameOf(p), type: 'mask', editLabel: t('skin.mask.edit', { name: nameOf(p) }),
    sub: <span data-testid="skin-mask-sub">{usesLeft(p) === undefined ? t('skin.mask.sub') : usesLeft(p) === 0 ? t('skin.mask.leftNone') : <span>{t('skin.mask.count', { count: usesLeft(p) })}</span>}</span>,
    action: <Button size="sm" onClick={() => void usedTonight(p, date, nameOf(p))} aria-label={t('skin.mask.usedFor', { name: nameOf(p) })} data-testid="skin-mask-used"><Check className="nav-icon" aria-hidden="true" />{t('skin.mask.used')}</Button>,
  }));
  const panel = skin.masks.map((p) => ({ id: p.id, name: p.name, type: p.type, info: p.info, sub: t('skin.type.mask') }));
  const parts = useProductsPanel({ kind: 'skin', prefix: 'skin-mask', products: panel, noBuy: true, addType: 'mask', remove: (id) => { const p = skin.masks.find((x) => x.id === id); if (p) void removeProduct(p); }, edit: (id) => setSheet({ product: skin.masks.find((p) => p.id === id) ?? null }),
    warnings: (info) => <SkinWarnings info={info} shelf={skin.products} pregnancy={skin.pregnancy} />,
    shelf: (h) => (
          <Shelf prefix="skin-mask" title={t('skin.mask.title')} rows={rows} loading={skin.loading} emptyText={t('skin.mask.empty')} addLabel={t('skin.mask.add')} buyLabel=""
            onAdd={h.add} onEdit={h.open} onRemove={h.remove} onBuy={() => undefined} />
        ) });
  return { ...parts, sheets: <>{parts.sheets}<ProductSheet open={!!sheet} product={sheet?.product ?? null} today={skin.today} onClose={() => setSheet(null)} /></> };
}

/** "3 days ago" in the app's words. */
export function useAgo() {
  const { t } = useTranslation();
  return (date: DateKey, today: DateKey): string => {
    const n = Math.max(0, daysSince(date, today));
    return n === 0 ? t('skin.mask.agoToday') : n === 1 ? t('skin.mask.agoYesterday') : t('skin.mask.ago', { count: n });
  };
}

const RECENT = 5;
function MaskHistory({ skin, date, onDateChange }: { skin: Skin; date: DateKey; onDateChange: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const ago = useAgo();
  const [open, setOpen] = useState(false);
  const [moreOpts, setMoreOpts] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const uses = skin.maskUses.filter((u) => skin.masks.some((m) => m.id === u.productId));
  const byId = new Map(skin.masks.map((m) => [m.id, m]));
  const dateText = (d: DateKey) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const sources = [...RULE_SOURCES.clashRetinoidAcid.sources, ...RULE_SOURCES.pmRetinoid.sources.slice(0, 1)];
  return (
    <Card className="ui-stack" data-testid="skin-mask-history" data-card="skin-mask-history">
      <div className="ui-card__title">{t('skin.mask.historyTitle')}</div>
      <Disclosure open={moreOpts} onToggle={() => setMoreOpts(!moreOpts)} testId="skin-mask-more-opts">{moreOpts ? t('skin.treat.lessOpts') : t('skin.treat.moreOpts')}</Disclosure>
      {(moreOpts || date < skin.today) && (
        <label className="field">
          <span className="field__label">{t('skin.treat.date')}</span>
          <input className="ui-input field__input" type="date" value={date} max={skin.today} onChange={(e) => e.target.value && onDateChange(e.target.value)} data-testid="skin-mask-date" />
        </label>
      )}
      {uses.length === 0 && !skin.loading && <p className="ui-muted" data-testid="skin-mask-none">{t('skin.mask.none')}</p>}
      {uses.length > 0 && (
        <ul className="rt-shelf__list" data-testid="skin-mask-uses">
          {uses.slice(0, RECENT).map((u: MaskUse) => {
            const p = byId.get(u.productId);
            const name = p ? nameOf(p) : '';
            return (
              <li key={u.id} className="rt-shelf__row" data-testid="skin-mask-use">
                <SwipeRow id={u.id} revealed={revealed === u.id} setRevealed={setRevealed} onRemove={() => void removeUse(u, p)} label={t('skin.mask.removeUse', { name, date: dateText(u.date) })}>
                  <div className="rt-shelf__inner">
                    <span className="rt-shelf__main">
                      <span className="rt-shelf__text">
                        <span className="rt-shelf__name">{name}</span>
                        <span className="rt-shelf__sub">{ago(u.date, skin.today)} · {dateText(u.date)}</span>
                      </span>
                    </span>
                  </div>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}
      {treatNudge(uses, skin.masks, skin.today) && !skin.loading && <p className="ui-muted" data-testid="skin-mask-treat">{t('skin.mask.treat')}</p>}
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="skin-mask-why-toggle">{t('skin.mask.why')}</Disclosure>
      {open && (
        <div className="ui-stack" data-testid="skin-mask-why">
          <p><strong>{t('skin.mask.tipTitle')}</strong></p>
          {(['tip1', 'tip2', 'tip3'] as const).map((k) => <p key={k} className="ui-muted">{t(`skin.mask.${k}`)}</p>)}
          <p className="ui-muted">
            {sources.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a className="ui-link" href={s.url} target="_blank" rel="noreferrer">{s.label}</a></span>)}{' '}<EvidenceBadge level="preliminary" />
          </p>
        </div>
      )}
    </Card>
  );
}
