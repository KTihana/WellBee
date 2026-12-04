import { useTranslation } from 'react-i18next';
import { Button, Segmented } from '../../components/ui';
import type { SkinType } from '../../lib/db/entities.ts';
import { useProfile } from '../setup/profileStore.ts';
import '../setup/strings.ts';
import { AddToCalendarToggle, useWhenLabels } from '../calendar/AddToCalendarButton.tsx';
import { whenText } from '../calendar/when.ts';
import { backToSuggested, DEFAULT_TIME, setOnCalendar } from './actions.ts';
import { useRoutineItems, type Skin } from './hooks.ts';
import './strings.ts';
import './nightStrings.ts';

/** Under "More" on the Plan routines card (what the editor sheet used to hold): skin type, Add to calendar for Morning and Evening, Back to suggested (Undo). */
export function SkinRoutineMore({ skin }: { skin: Skin }) {
  const { t } = useTranslation();
  const items = useRoutineItems();
  const labels = useWhenLabels();
  const skinType = useProfile((st) => st.profile?.skinType);
  return (
    <>
      <div className="field">
        <span className="field__label" id="skin-type-l">{t('setup.skinType')}</span>
        <Segmented<SkinType | ''> className="seg--2col" labelledBy="skin-type-l" value={skinType ?? ''} onChange={(v) => { if (v) void useProfile.getState().save({ skinType: v === skinType ? undefined : v }); }}
          options={(['dry', 'normal', 'oily', 'combination', 'sensitive'] as const).map((v) => ({ value: v, label: t(`setup.skin.${v}`), testId: `skin-type-${v}` }))} />
      </div>
      {(['am', 'pm'] as const).map((w) => {
        const item = items[w];
        const on = !!item && !item.archived;
        return (
          <div key={w} className="skin-cal__block" data-testid={`skin-cal-${w}`}>
            <span className="field__label">{t(`skin.routines.${w}`)}</span>
            <AddToCalendarToggle item={on ? item : undefined} when={on && item ? whenText(item.recurrence, item.time, undefined, labels) : `${labels.daily} · ${DEFAULT_TIME[w]}`} onAdd={() => setOnCalendar(w, true)} onRemove={() => setOnCalendar(w, false)} testId={`skin-oncal-${w}`} />
          </div>
        );
      })}
      <Button onClick={() => void backToSuggested()} disabled={!skin.saved.am && !skin.saved.pm} data-testid="skin-edit-back">{t('routine.editor.back')}</Button>
    </>
  );
}
