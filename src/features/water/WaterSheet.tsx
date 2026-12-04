import { useTranslation } from 'react-i18next';
import { LogEditor } from '../../components/log/LogEditor';
import { logCreate } from '../../lib/log';
import { DEFAULT_WATER_ML, dayKey, timeKey, waterFields } from './water';
import i18n from '../../i18n';

/** "Different amount" sheet (long-press on Quick add > Water). */
export default function WaterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <LogEditor open={open} title={t('water.newTitle')} fields={waterFields(t)}
      values={{ ml: DEFAULT_WATER_ML, date: dayKey(), time: timeKey() }}
      onClose={onClose}
      onSave={(v) => { onClose(); void logCreate('waterLog', { date: String(v.date ?? dayKey()), time: v.time as string | undefined, ml: Number(v.ml) || DEFAULT_WATER_ML }, i18n.t('water.added', { ml: v.ml })); }} />
  );
}
