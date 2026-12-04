import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui';
import { SPF_CHIPS, UVA_MARKS } from '../../lib/skin/spf.ts';
import './strings.ts';

export interface SpfValue { spf: number | null; plus: boolean; uva: string | null }

/** Optional sun protection of a product: chips 15 / 20 / 30 / 50 / 50+, a custom number, and the UVA mark. Tapping the chosen chip clears it. */
export function SpfField({ value, onChange }: { value: SpfValue; onChange: (v: SpfValue) => void }) {
  const { t } = useTranslation();
  const preset = value.spf != null && (SPF_CHIPS as readonly number[]).includes(value.spf) && !(value.plus && value.spf !== 50);
  const [custom, setCustom] = useState(value.spf != null && !preset);
  const pick = (spf: number, plus = false) => onChange(value.spf === spf && value.plus === plus ? { ...value, spf: null, plus: false } : { ...value, spf, plus });
  return (
    <>
      <div className="field" data-testid="spf-field">
        <span className="field__label" id="skin-spf-l">{t('skin.spf.label')}</span>
        <div className="ui-chips" role="group" aria-labelledby="skin-spf-l">
          {SPF_CHIPS.map((n) => <Chip key={n} active={value.spf === n && !value.plus && !custom} onClick={() => { setCustom(false); pick(n); }} data-testid={`spf-${n}`}>{n}</Chip>)}
          <Chip active={value.spf === 50 && value.plus && !custom} onClick={() => { setCustom(false); pick(50, true); }} data-testid="spf-50plus">50+</Chip>
          <Chip active={custom} onClick={() => setCustom(!custom)} data-testid="spf-custom">{t('skin.spf.other')}</Chip>
        </div>
        {custom && <input className="ui-input field__input" inputMode="numeric" aria-label={t('skin.spf.custom')} value={value.spf ?? ''} data-testid="spf-custom-input"
          onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 3)); onChange({ ...value, spf: n > 0 ? n : null, plus: false }); }} />}
      </div>
      <div className="field">
        <span className="field__label" id="skin-uva-l">{t('skin.spf.uvaLabel')}</span>
        <div className="ui-chips" role="group" aria-labelledby="skin-uva-l">
          {UVA_MARKS.map((m) => <Chip key={m} active={value.uva === m} onClick={() => onChange({ ...value, uva: value.uva === m ? null : m })} data-testid={`uva-${m}`}>{m}</Chip>)}
        </div>
      </div>
    </>
  );
}
