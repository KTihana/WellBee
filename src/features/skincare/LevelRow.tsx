import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Card, CloseButton, Disclosure, Segmented } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { LEVEL_SOURCES, SKIN_LEVELS, type SkinLevel } from '../../lib/skin/level.ts';
import { setSkinLevel } from './actions.ts';
import type { Skin } from './hooks.ts';
import './strings.ts';
import './nightStrings.ts';

/** Plan tab, after the Evening card: one visible row "Skin tolerance · Experienced ›" that opens a sheet with the three levels, Why? with sources and (via the toast) Undo. */
export function SkinLevelRow({ skin }: { skin: Skin }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Card className="rt-routines" data-testid="skin-level-card" data-card="skin-level">
        <ul className="rt-rlist">
          <li>
            <div className="rt-rrow">
              <button type="button" className="rt-rrow__main rt-rrow__main--go" onClick={() => setOpen(true)} data-testid="skin-level-row">
                <span className="rt-rrow__name">{t('skin.level.title')}</span>
                <span className="rt-rrow__sub">{t(`skin.level.${skin.level}`)}</span>
                <ChevronRight className="nav-icon rt-rrow__go" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="skin-level-title">
        <LevelBody skin={skin} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

function LevelBody({ skin, onClose }: { skin: Skin; onClose: () => void }) {
  const { t } = useTranslation();
  const [why, setWhy] = useState(false);
  return (
    <div className="sheet__body" data-testid="skin-level-sheet">
      <div className="sheet__head">
        <h2 id="skin-level-title" className="ui-card__title">{t('skin.level.title')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <Segmented<SkinLevel> labelledBy="skin-level-title" value={skin.level} onChange={(v) => { if (v !== skin.level) { void setSkinLevel(v); onClose(); } }}
        options={SKIN_LEVELS.map((v) => ({ value: v, label: t(`skin.level.${v}`), testId: `skin-level-${v}` }))} />
      {skin.level === 'experienced' && skin.pregnancy !== 'off' && <p className="ui-muted" data-testid="skin-level-preg">{t('skin.level.preg')}</p>}
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="skin-level-why">{t('skin.level.why')}</Disclosure>
      {why && (
        <div className="ui-stack" data-testid="skin-level-why-text">
          <p className="ui-muted">{t('skin.level.whyText')}</p>
          <p className="ui-muted">{LEVEL_SOURCES.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a className="ui-link" href={s.url} target="_blank" rel="noreferrer">{s.label}</a></span>)}</p>
        </div>
      )}
    </div>
  );
}
