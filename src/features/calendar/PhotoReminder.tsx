import { useTranslation } from 'react-i18next';
import type { PhotoArea } from '../../lib/progressPhotos.ts';
import { dayKey } from '../water/water.ts';
import { AddToCalendarToggle } from './AddToCalendarButton.tsx';
import { shortDay } from './dates.ts';
import { setPhotoReminder, type PhotoReminderState } from './photoReminder.ts';
import './photoStrings.ts';

/** The shared add-to-calendar toggle for an area's monthly photo reminder: "In calendar" + "Monthly · Sat 12 Dec"; on the due day that text says it is photo day (same line, so nothing resizes). */
export function PhotoReminderToggle({ area, state, dates }: { area: PhotoArea; state: PhotoReminderState; dates: string[] }) {
  const { t, i18n } = useTranslation();
  const when = state.due ? t('photoRem.dayToday') : `${t('photoRem.every')} · ${shortDay(state.next ?? dayKey(), i18n.language)}`;
  return (
    <AddToCalendarToggle item={state.item} when={when} loading={state.loading} testId={`photo-atc-${area}`}
      onAdd={() => setPhotoReminder(area, true, dates)} onRemove={() => setPhotoReminder(area, false, dates)} />
  );
}
