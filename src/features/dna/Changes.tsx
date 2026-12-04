import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Card, CloseButton, Disclosure, SeeLink, SortableStack } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { useTranslation } from 'react-i18next';
import { MODULE_ROUTE } from './config.ts';
import { useDescribe } from './parts.tsx';
import { groupChanges, moveOf, rowText } from './changeCards.ts';
import { reasonPath } from './reasons.ts';
import './dnaStrings.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import type { ChangeLine, DnaView } from './view.ts';

const GRID = 'page-grid settings-grid settings-flow';

const CAP = new Set(['caffeineMgMax', 'satFatGMaxPct', 'addedSugarGMax', 'sodiumMgMax']);
const num = (n: number) => Math.round(n * 10) / 10;

/** Card title: "Water goal: 7 → 8 glasses" when the app has a default, plain words when it has none. */
function useTitle(profile: DnaProfile) {
  const { t, i18n } = useTranslation();
  const describe = useDescribe();
  return (l: ChangeLine): string => {
    if (typeof l.value !== 'number') return describe(l);
    const tail = l.target.split('.').pop() as string;
    const label = t(`dna.chg.name.${tail}`, { defaultValue: '' });
    const unit = t(`dna.chg.unit.${tail}`, { defaultValue: '' });
    const move = moveOf(profile, l.target);
    if (move && label) {
      const kind = tail === 'waterMl' ? 'water' : CAP.has(tail) ? 'cap' : 'goal';
      return t(`dna.chg.fmt.${kind}`, { label, unit, from: num(move.from), to: num(move.to) });
    }
    const v = num(Math.abs(l.value));
    const neg = l.value < 0 ? 'Neg' : '';
    if (i18n.exists(`dna.chg.sp.${tail}${neg}`)) return t(`dna.chg.sp.${tail}${neg}`, { v });
    if (!label) return describe(l);
    const kind = l.op === 'max' ? 'plainMax' : l.op === 'min' ? 'plainMin' : l.op === 'set' ? 'plainSet' : l.value < 0 ? 'plainAddNeg' : 'plainAdd';
    return t(`dna.chg.fmt.${kind}`, { label, unit, v });
  };
}

/** The detail of one change: what it does, and the genes behind it under "Why?". Opens from a row. */
function ChangeSheet({ line, view, title, onClose, onOpen }: { line: ChangeLine | null; view: DnaView; title: string; onClose: () => void; onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const [why, setWhy] = useState(false);
  const path = line ? reasonPath(line.target, line.markerIds, (k) => i18n.exists(`dna.chg.${k}`)) : null;
  return (
    <Sheet open={!!line} onClose={() => { setWhy(false); onClose(); }} labelledBy="dna-chg-title">
      {line && (
        <div className="sheet__body" data-testid="dna-change-sheet">
          <div className="sheet__head"><h2 id="dna-chg-title" className="ui-card__title">{rowText(title)}</h2><CloseButton onClick={() => { setWhy(false); onClose(); }} /></div>
          {path && <p className="dna-finding__what">{t(`dna.chg.${path}`)}</p>}
          <Disclosure open={why} onToggle={() => setWhy(!why)} className="dna-finding__why">{t('dna.short.why')}</Disclosure>
          {why && (
            <div className="dna-line__tags">
              {line.markerIds.map((id) => <button key={id} type="button" className="dna-tag" onClick={() => { setWhy(false); onClose(); onOpen(id); }}>{view.byId.get(id)?.gene ?? id}</button>)}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** "What changed": one card per area (Nutrition targets, Skin, Fitness ...) with short rows; a tap opens the detail. */
export function Changes({ view, profile, onOpen }: { view: DnaView; profile: DnaProfile; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const title = useTitle(profile);
  const [sel, setSel] = useState<ChangeLine | null>(null);
  const groups = groupChanges(view.changes, profile);
  if (!groups.length) return <section className="ui-card"><p className="dna-muted">{t('dna.changes.empty')}</p></section>;
  return (
    <>
      <SortableStack pageId="dna.changes" className={GRID} testId="dna-changes" items={groups.map((g) => {
        const to = MODULE_ROUTE[g.module];
        return { id: `mod.${g.module}`, node: (
          <Card className="dna-chg" data-testid={`dna-chg-${g.module}`}>
            <div className="dna-module__head">
              <h2 className="dna-card-title">{t(`dna.modules.${g.module}`)}</h2>
              {to && <SeeLink to={to}>{t('dna.detail.open', { module: t(`dna.modules.${g.module}`) })}</SeeLink>}
            </div>
            <ul className="dna-chg__list">
              {g.lines.map((l) => (
                <li key={l.key}>
                  <button type="button" className="dna-chg__row" onClick={() => setSel(l)} data-testid="dna-chg-row"><span className="dna-chg__text">{rowText(title(l))}</span><ChevronRight className="dna-icon dna-result__go" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          </Card>) };
      })} />
      <ChangeSheet line={sel} view={view} title={sel ? title(sel) : ''} onClose={() => setSel(null)} onOpen={onOpen} />
    </>
  );
}
