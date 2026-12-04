import { useTranslation } from 'react-i18next';
import { Check, Plus } from 'lucide-react';
import { Card } from '../../components/ui';
import type { SkinArea } from '../../lib/db/entities.ts';
import { tapAddon } from './actions.ts';
import type { Skin } from './hooks.ts';
import { ADDON_AREAS, setAddOn } from './moreActions.ts';
import './moreStrings.ts';

/**
 * Body, lips and hands: a compact box on the Today tab. Each area is a row with a tick circle (tap = tick in place; the box never resizes). An area you have not added yet shows a
 * plus circle: one tap adds a plain product for it (rename or remove it under Products).
 */
export function BodyCard({ skin, date }: { skin: Skin; date: string }) {
  const { t } = useTranslation();
  const done = skin.addonTicks[date] ?? [];
  return (
    <Card className="skin-addons rt-o3 ui-stack" data-testid="skin-addons" data-card="skin-addons">
      <div className="ui-card__title">{t('skin.addon.title')}</div>
      <ul className="rt-steps">
        {ADDON_AREAS.map((a: SkinArea) => {
          const p = skin.addOns.find((x) => x.area === a);
          return (
            <li key={a}>
              {p ? (
                <button type="button" className="rt-step" role="checkbox" aria-checked={done.includes(p.id)} onClick={() => void tapAddon(date, p.id)} data-testid={`skin-addon-${a}`}>
                  <span className="cal-occ__box rt-step__box"><Check className="cal-occ__check" aria-hidden="true" /></span>
                  <span className="rt-step__text"><b className="rt-step__name">{p.name}</b><span className="rt-step__sub">{t(`skin.addon.when.${a}`)}</span></span>
                </button>
              ) : (
                <button type="button" className="rt-step rt-step--add" onClick={() => void setAddOn(a, true, skin.addOns)} aria-label={t('routine.body.add', { name: t(`skin.addon.name.${a}`) })} data-testid={`skin-addon-${a}`}>
                  <span className="cal-occ__box rt-step__box"><Plus className="cal-occ__check" aria-hidden="true" /></span>
                  <span className="rt-step__text"><b className="rt-step__name">{t(`skin.addon.${a}`)}</b></span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
