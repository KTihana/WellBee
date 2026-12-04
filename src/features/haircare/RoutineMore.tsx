import { useTranslation } from 'react-i18next';
import { Button, Segmented, SwitchRow } from '../../components/ui';
import type { HairType } from '../../lib/db/hair-entities.ts';
import { HAIR_BODY } from '../../lib/hair/catalog.ts';
import { backToSuggested, setHairType, setHeat } from './actions.ts';
import type { Hair } from './hooks.ts';
import './strings.ts';

/** Under "More" on the Plan routines card (what the editor sheet used to hold): hair type, heat tools, Back to suggested (Undo). How often to wash and Add to calendar are on the Wash days card above. */
export function HairRoutineMore({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="field">
        <span className="field__label" id="hair-type-l">{t('hair.edit.hairType')}</span>
        <Segmented<HairType | ''> className="seg--2col" labelledBy="hair-type-l" value={hair.hairType ?? ''} onChange={(v) => { if (v) void setHairType(v === hair.hairType ? undefined : v); }}
          options={HAIR_BODY.map((h) => ({ value: h, label: t(`hair.hairType.${h}`), testId: `hair-body-${h}` }))} />
      </div>
      <SwitchRow label={t('hair.edit.heatTools')} on={hair.heat} onToggle={() => void setHeat(!hair.heat)} testId="hair-heat-switch" />
      <Button onClick={() => void backToSuggested()} disabled={!hair.saved.wash && !hair.saved.light} data-testid="hair-edit-back">{t('routine.editor.back')}</Button>
    </>
  );
}
