import { useTranslation } from 'react-i18next';
import { FLOW_COLOUR_HEX, FLOW_COLOURS, type FlowColour } from './dayLevels.ts';
import './strings.ts';

/** Optional flow colour: five round swatches with their name under each. One tap picks, the same one again clears. Waits (dimmed, same size) until there is flow. */
export function ColourRow({ value, enabled, onPick }: { value?: FlowColour; enabled: boolean; onPick: (c: FlowColour) => void }) {
  const { t } = useTranslation();
  return (
    <div className="swatch-row" role="group" aria-label={t('cycle.log.colour')} data-testid="flow-colour" data-off={enabled ? undefined : ''}>
      {FLOW_COLOURS.map((c) => (
        <button key={c} type="button" className="swatch" aria-pressed={value === c} disabled={!enabled} onClick={() => onPick(c)} data-testid={`colour-${c}`}>
          <span className="swatch__dot" style={{ background: FLOW_COLOUR_HEX[c] }} aria-hidden="true" />
          <span className="swatch__label">{t(`cycle.colour.${c}`)}</span>
        </button>
      ))}
    </div>
  );
}
