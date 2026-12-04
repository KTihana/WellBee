import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Minus, Plus } from 'lucide-react';
import { Button, Card, Chip, CloseButton, RemoveButton, SwipeRow } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { saveStaple, useStapleStates } from './dailyStaples.ts';
import type { StapleDef } from '../../lib/dailyStaples.ts';
import './stapleStrings.ts';

/** Settings / Habits > Daily foods: each staple that is on is a row (tap = change the amount, swipe or the trash in the sheet = remove, with Undo); removed ones come back with one tap. */
export function DailyFoodsSettings({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, i18n } = useTranslation();
  const states = useStapleStates();
  const [open, setOpen] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const nameOf = (d: StapleDef) => (i18n.language === 'hr' ? d.hr : d.en);
  const on = states.filter((s) => s.on), off = states.filter((s) => !s.on);
  const cur = states.find((s) => s.def.key === open);
  const remove = (d: StapleDef) => { setOpen(null); void saveStaple(d, { on: false }, t('staples.off', { name: nameOf(d) })); };
  const body = (
    <>
      {!embedded && <div className="ui-card__title">{t('staples.settingsTitle')}</div>}
      {on.length === 0 && <p className="ui-muted">{t('staples.none')}</p>}
      {on.map(({ def, pieces }) => (
        <SwipeRow key={def.key} id={def.key} revealed={revealed === def.key} setRevealed={setRevealed} onRemove={() => remove(def)} label={nameOf(def)} className="staples-set__row" testId="staple-set-row">
          <button type="button" className="meal__row staples-set__btn" onClick={() => setOpen(def.key)} data-testid="staple-set-open">
            <span className="meal__name">{nameOf(def)}</span>
            <span className="meal__kcal">{t('staples.countDay', { count: pieces })}</span>
            <ChevronRight className="nav-icon" aria-hidden="true" />
          </button>
        </SwipeRow>
      ))}
      {off.length > 0 && (
        <div className="ui-chips">
          {off.map(({ def }) => <Chip key={def.key} onClick={() => void saveStaple(def, { on: true })} data-testid="staple-set-add"><Plus className="quick__plus" aria-hidden="true" />{t('staples.addOne', { name: nameOf(def) })}</Chip>)}
        </div>
      )}
      <Sheet open={!!cur} onClose={() => setOpen(null)} labelledBy="staple-sheet-title">
        {cur && (
          <div className="sheet__body" data-testid="staple-sheet">
            <div className="sheet__head"><h2 id="staple-sheet-title" className="ui-card__title">{nameOf(cur.def)}</h2><CloseButton onClick={() => setOpen(null)} /></div>
            <div className="field">
              <span className="field__label">{t('staples.amount')}</span>
              <div className="staples-set__step">
                <button type="button" className="icon-btn" aria-label="-" disabled={cur.pieces <= 1} onClick={() => void saveStaple(cur.def, { pieces: cur.pieces - 1 })} data-testid="staple-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
                <span className="staples-set__n" data-testid="staple-n">{cur.pieces}</span>
                <button type="button" className="icon-btn" aria-label="+" disabled={cur.pieces >= 10} onClick={() => void saveStaple(cur.def, { pieces: cur.pieces + 1 })} data-testid="staple-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
              </div>
            </div>
            <div className="sheet__actions">
              <RemoveButton label={t('staples.remove')} onClick={() => remove(cur.def)} data-testid="staple-remove" />
              <Button type="button" variant="primary" className="sheet__save" onClick={() => setOpen(null)} data-testid="staple-done">{t('staples.done')}</Button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
  if (embedded) return <div className="ui-stack staples-set" data-testid="staples-settings">{body}</div>;
  return <Card className="ui-stack staples-set" data-testid="staples-settings">{body}</Card>;
}
