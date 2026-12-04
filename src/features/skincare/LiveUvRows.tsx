import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPinOff, Sun } from 'lucide-react';
import { SwitchRow } from '../../components/ui';
import { useUv } from './uvStore.ts';
import './uvStrings.ts';

/** Settings rows: the "Live UV" switch (on = location allowed and UV shown) and "Forget location". */
export function LiveUvRows() {
  const { t } = useTranslation();
  const hydrate = useUv((s) => s.hydrate);
  const on = useUv((s) => s.on && !!s.loc);
  const hasLoc = useUv((s) => !!s.loc);
  const denied = useUv((s) => s.denied);
  const [why, setWhy] = useState<string | null>(null);
  useEffect(() => { void hydrate(); }, [hydrate]);
  const toggle = async () => {
    const r = await useUv.getState().setOn(!on);
    setWhy(r === 'denied' || r === 'unsupported' || r === 'error' ? r : null);
  };
  return (
    <>
      <SwitchRow label={t('uv.setting')} icon={<Sun className="opt__icon" aria-hidden="true" />} on={on} onToggle={() => void toggle()} testId="live-uv" />
      {(why || denied) && <p className="ui-muted settings-note">{t(`uv.${why ?? 'denied'}`)}</p>}
      {hasLoc && (
        <button type="button" className="ui-link" onClick={() => { setWhy(null); void useUv.getState().forget(); }} data-testid="uv-forget">
          <MapPinOff className="nav-icon" aria-hidden="true" />{t('uv.forget')}
        </button>
      )}
    </>
  );
}
