import { useTranslation } from 'react-i18next';
import { CloseButton, Segmented } from '../../components/ui';
import type { StoolEntry, StoolShape } from '../../lib/db/health-entities.ts';
import { BLOOD_COLOURS, BLOOD_SOURCE_URL, BRISTOL, SHAPES, STOOL_SIZES, exactPatch, shapeOf, shapePatch } from '../../lib/symptoms.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { Bristol } from './Bristol.tsx';
import { setStool } from './actions.ts';
import './strings.ts';
import './health.css';

/** Which Bristol drawing stands for each group. */
const GROUP_ICON: Record<StoolShape, number> = { hard: 1, normal: 4, loose: 7 };

/** Three big tiles: Hard / Normal / Loose. Acts on `entry` (the newest one): picks or clears its group, never adds an entry. Dimmed and disabled without an entry. */
export function ShapeTiles({ entry }: { entry?: StoolEntry }) {
  const { t } = useTranslation();
  const on = entry ? shapeOf(entry) : undefined;
  return (
    <div className="shape-tiles" role="group" aria-label={t('tracker.dig.type')} data-ready={!!entry}>
      {SHAPES.map((g) => (
        <button key={g} type="button" className="shape-tile" disabled={!entry} aria-pressed={on === g} onClick={() => entry && void setStool(entry.id, shapePatch(entry, g))} data-testid={`shape-${g}`}>
          <Bristol n={GROUP_ICON[g]} />
          <span className="shape-tile__word">{t(`tracker.shape.${g}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** Optional size (Small / Medium / Large) for a bowel movement; tapping the active one clears it. */
export function SizePicker({ entry }: { entry?: StoolEntry }) {
  const { t } = useTranslation();
  return (
    <div className="field">
      <span className="field__label">{t('tracker.dig.size')}</span>
      <Segmented
        label={t('tracker.dig.size')}
        value={entry?.size ?? ''}
        disabled={!entry}
        onChange={(v) => entry && void setStool(entry.id, { size: entry.size === v ? undefined : (v as StoolEntry['size']) })}
        testId="stool-size"
        options={STOOL_SIZES.map((s) => ({ value: s, label: t(`tracker.dig.sizes.${s}`), testId: `stool-size-${s}` }))}
      />
    </div>
  );
}

/** The 7 exact types as drawings with their words, in a sheet. Picking one sets it on the entry and selects its group. */
export function BristolSheet({ entry, onClose }: { entry?: StoolEntry; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open={!!entry} onClose={onClose} labelledBy="bristol-sheet-title">
      {entry && (
        <div className="sheet__body" data-testid="bristol-sheet">
          <div className="sheet__head"><h2 id="bristol-sheet-title" className="ui-card__title">{t('tracker.dig.exact')}</h2><CloseButton onClick={onClose} /></div>
          <div className="bristol-list" role="group" aria-label={t('tracker.dig.exact')}>
            {BRISTOL.map((n) => (
              <button key={n} type="button" className="bristol-opt" aria-pressed={entry.bristol === n} onClick={() => { void setStool(entry.id, exactPatch(entry, n)); onClose(); }} data-testid={`bristol-opt-${n}`}>
                <Bristol n={n} />
                <span className="bristol-opt__text"><b>{t('tracker.bristol.type', { n })}</b><span>{t(`tracker.bristol.${n}`)}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** What the Blood row shows: No, Yes, or the colour. */
export const bloodSummary = (e: StoolEntry | undefined, t: (k: string) => string): string => (!e?.blood ? t('tracker.dig.no') : e.bloodColour ? t(`tracker.dig.bloodColour.${e.bloodColour}`) : t('tracker.dig.yes'));

/** Blood: No | Yes; Yes shows Bright red | Dark or black and one calm NHS-sourced line. Used in the Blood sheet and in the entry's edit sheet. */
export function BloodControls({ entry }: { entry: StoolEntry }) {
  const { t } = useTranslation();
  const yes = !!entry.blood;
  return (
    <div className="blood-row" data-testid="blood-row">
      <Segmented<'no' | 'yes'> label={t('tracker.dig.bloodLabel')} value={yes ? 'yes' : 'no'} testId="blood-seg"
        onChange={(v) => void setStool(entry.id, v === 'yes' ? { blood: true } : { blood: undefined, bloodColour: undefined })}
        options={[{ value: 'no', label: t('tracker.dig.no'), testId: 'blood-no' }, { value: 'yes', label: t('tracker.dig.yes'), testId: 'blood-yes' }]} />
      {yes && (
        <>
          <Segmented<'red' | 'dark'> label={t('tracker.dig.bloodColour.label')} value={entry.bloodColour ?? ('' as 'red')} testId="blood-colour"
            onChange={(v) => void setStool(entry.id, { bloodColour: entry.bloodColour === v ? undefined : v })}
            options={BLOOD_COLOURS.map((c) => ({ value: c, label: t(`tracker.dig.bloodColour.${c}`), testId: `blood-${c}` }))} />
          <p className="blood-row__note ui-muted" data-testid="blood-note">{t(`tracker.dig.bloodNote.${entry.bloodColour === 'red' ? 'red' : entry.bloodColour === 'dark' ? 'dark' : 'none'}`)} <a href={BLOOD_SOURCE_URL} target="_blank" rel="noreferrer">{t('tracker.dig.bloodSource')}</a></p>
        </>
      )}
    </div>
  );
}

/** The sheet behind the Blood row of the card (acts on the newest entry). */
export function BloodSheet({ entry, onClose }: { entry?: StoolEntry; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open={!!entry} onClose={onClose} labelledBy="blood-sheet-title">
      {entry && (
        <div className="sheet__body" data-testid="blood-sheet">
          <div className="sheet__head"><h2 id="blood-sheet-title" className="ui-card__title">{t('tracker.dig.bloodLabel')}</h2><CloseButton onClick={onClose} /></div>
          <BloodControls entry={entry} />
        </div>
      )}
    </Sheet>
  );
}
